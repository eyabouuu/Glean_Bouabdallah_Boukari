-- Tables de Glean. Ce fichier peut être relancé sans risque (IF NOT EXISTS).
-- Lancer : npm run db:init

-- ============================================================
-- 0. FONCTIONS UTILES
-- ============================================================

-- Distance en km entre deux points GPS (formule de Haversine)
CREATE OR REPLACE FUNCTION distance_km(
  lat1 DOUBLE PRECISION, lng1 DOUBLE PRECISION,
  lat2 DOUBLE PRECISION, lng2 DOUBLE PRECISION
) RETURNS DOUBLE PRECISION LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT 6371 * 2 * ASIN(SQRT(LEAST(1,
    POWER(SIN(RADIANS(lat2 - lat1) / 2), 2) +
    COS(RADIANS(lat1)) * COS(RADIANS(lat2)) * POWER(SIN(RADIANS(lng2 - lng1) / 2), 2)
  )))
$$;

-- ============================================================
-- 1. COMPTES
-- ============================================================

-- Tous les comptes : bénéficiaires, restaurants et administrateurs
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  role          TEXT NOT NULL CHECK (role IN ('beneficiaire', 'restaurant', 'admin')),
  email         TEXT NOT NULL UNIQUE,
  phone         TEXT,
  password_hash TEXT NOT NULL,
  address       TEXT,
  city          TEXT,
  latitude      NUMERIC(9, 6),
  longitude     NUMERIC(9, 6),
  -- en_attente : inscrit, pas encore vérifié par l'admin
  status        TEXT NOT NULL DEFAULT 'en_attente'
                CHECK (status IN ('en_attente', 'actif', 'refuse', 'suspendu')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Date à laquelle l'admin a validé le compte
ALTER TABLE users ADD COLUMN IF NOT EXISTS validated_at TIMESTAMPTZ;

-- Informations propres aux bénéficiaires (1 ligne par compte bénéficiaire)
CREATE TABLE IF NOT EXISTS beneficiaries (
  user_id     INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  first_name  TEXT NOT NULL,
  last_name   TEXT NOT NULL,
  birth_date  DATE NOT NULL,
  cin         CHAR(8) NOT NULL UNIQUE,
  proof_type  TEXT NOT NULL,
  proof_path  TEXT NOT NULL,   -- chemin du fichier dans uploads/justificatifs
  proof_name  TEXT NOT NULL,   -- nom d'origine du fichier envoyé
  proof_mime  TEXT NOT NULL    -- image/png, image/jpeg ou application/pdf
);

-- Colonnes ajoutées après coup (marche même si la table contient déjà des comptes)
ALTER TABLE beneficiaries ADD COLUMN IF NOT EXISTS lang        TEXT     NOT NULL DEFAULT 'fr'
                          CHECK (lang IN ('fr', 'ar'));
ALTER TABLE beneficiaries ADD COLUMN IF NOT EXISTS sms_consent BOOLEAN  NOT NULL DEFAULT FALSE;
ALTER TABLE beneficiaries ADD COLUMN IF NOT EXISTS consent_at  TIMESTAMPTZ;
-- Nombre maximum de repas réservés par jour (anti-abus)
ALTER TABLE beneficiaries ADD COLUMN IF NOT EXISTS daily_limit SMALLINT NOT NULL DEFAULT 2
                          CHECK (daily_limit > 0);

-- Informations propres aux restaurants
CREATE TABLE IF NOT EXISTS restaurants (
  user_id        INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  name           TEXT NOT NULL,
  manager_name   TEXT NOT NULL,
  tax_id         TEXT NOT NULL,
  opening_hours  TEXT
);

-- ============================================================
-- 2. OFFRES ET STOCK PARTAGÉ
-- ============================================================

-- Une offre = un lot de portions qu'un restaurant donne ce jour-là.
-- portions_left est LE stock partagé : chaque réservation confirmée le diminue de 1.
CREATE TABLE IF NOT EXISTS offers (
  id              SERIAL PRIMARY KEY,
  restaurant_id   INTEGER NOT NULL REFERENCES restaurants(user_id) ON DELETE CASCADE,
  title           TEXT NOT NULL,
  description     TEXT,
  category        TEXT NOT NULL,
  allergens       TEXT[] NOT NULL DEFAULT '{}',
  tags            TEXT[] NOT NULL DEFAULT '{}',
  photo_path      TEXT,                          -- nom du fichier dans uploads/offres
  portions_total  INTEGER NOT NULL CHECK (portions_total > 0),
  portions_left   INTEGER NOT NULL,
  pickup_start    TIMESTAMPTZ NOT NULL,
  pickup_end      TIMESTAMPTZ NOT NULL,
  -- ouverte : réservable / ecoulee : stock à 0 / expiree : créneau passé / retiree : retirée
  status          TEXT NOT NULL DEFAULT 'ouverte'
                  CHECK (status IN ('ouverte', 'ecoulee', 'expiree', 'retiree')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- La base refuse un stock négatif ou plus grand que le total
  CHECK (portions_left BETWEEN 0 AND portions_total),
  CHECK (pickup_end > pickup_start)
);

-- Portions MISES DE CÔTÉ pour une proposition SMS en attente de réponse (30 min max).
-- Le stock d'une offre se lit ainsi :
--   portions_left  = libres (réservables sur le site)
--   portions_held  = mises de côté pour un bénéficiaire prévenu par SMS
--   le reste       = réservées (confirmées ou retirées)
ALTER TABLE offers ADD COLUMN IF NOT EXISTS portions_held INTEGER NOT NULL DEFAULT 0;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'offers_stock_check') THEN
    ALTER TABLE offers ADD CONSTRAINT offers_stock_check
      CHECK (portions_held >= 0 AND portions_left + portions_held <= portions_total);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS offers_status_idx     ON offers (status);
CREATE INDEX IF NOT EXISTS offers_restaurant_idx ON offers (restaurant_id);

-- ============================================================
-- 3. RÉSERVATIONS ET CODES DE RETRAIT
-- ============================================================

CREATE TABLE IF NOT EXISTS reservations (
  id                SERIAL PRIMARY KEY,
  offer_id          INTEGER NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
  beneficiary_id    INTEGER NOT NULL REFERENCES beneficiaries(user_id) ON DELETE CASCADE,
  canal             TEXT NOT NULL CHECK (canal IN ('site', 'sms')),
  -- en_attente : SMS envoyé, on attend "OUI" / confirmee : code donné, portion bloquée
  -- retiree : repas récupéré / expiree : pas de réponse ou pas venu / annulee : annulée
  status            TEXT NOT NULL DEFAULT 'en_attente'
                    CHECK (status IN ('en_attente', 'confirmee', 'retiree', 'expiree', 'annulee')),
  pickup_code       VARCHAR(7),                  -- format GL-1234
  expires_at        TIMESTAMPTZ,                 -- limite pour répondre OUI
  reminder_sent_at  TIMESTAMPTZ,                 -- quand la relance a été envoyée
  confirmed_at      TIMESTAMPTZ,
  picked_up_at      TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (pickup_code IS NULL OR status <> 'en_attente')
);

-- Un bénéficiaire ne peut pas avoir 2 réservations EN COURS sur la même offre
CREATE UNIQUE INDEX IF NOT EXISTS reservations_one_active_idx
  ON reservations (offer_id, beneficiary_id)
  WHERE status IN ('en_attente', 'confirmee');

-- Deux réservations confirmées ne peuvent pas avoir le même code de retrait
CREATE UNIQUE INDEX IF NOT EXISTS reservations_active_code_idx
  ON reservations (pickup_code)
  WHERE status = 'confirmee';

-- Pour trouver vite les propositions SMS dont le délai est dépassé
CREATE INDEX IF NOT EXISTS reservations_pending_idx
  ON reservations (expires_at)
  WHERE status = 'en_attente';

-- ============================================================
-- 4. JOURNAL DES SMS
-- ============================================================

CREATE TABLE IF NOT EXISTS sms_log (
  id              SERIAL PRIMARY KEY,
  user_id         INTEGER REFERENCES users(id) ON DELETE SET NULL,  -- NULL si numéro inconnu
  reservation_id  INTEGER REFERENCES reservations(id) ON DELETE SET NULL,
  offer_id        INTEGER REFERENCES offers(id) ON DELETE SET NULL,
  phone           TEXT NOT NULL,
  direction       TEXT NOT NULL CHECK (direction IN ('envoye', 'recu')),
  -- proposition / relance / code / annulation / info : envoyés ; reponse : reçu
  kind            TEXT NOT NULL
                  CHECK (kind IN ('proposition', 'relance', 'code', 'annulation', 'info', 'reponse')),
  body            TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'livre'
                  CHECK (status IN ('en_attente', 'livre', 'echec')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS sms_log_created_idx ON sms_log (created_at DESC);

-- ============================================================
-- 5. POINTS ET RÉCOMPENSES DES RESTAURANTS
-- ============================================================

CREATE TABLE IF NOT EXISTS points_log (
  id              SERIAL PRIMARY KEY,
  restaurant_id   INTEGER NOT NULL REFERENCES restaurants(user_id) ON DELETE CASCADE,
  points          INTEGER NOT NULL,
  reason          TEXT NOT NULL,     -- Offre publiée / Repas retiré / Offre entièrement écoulée
  offer_id        INTEGER REFERENCES offers(id) ON DELETE SET NULL,
  reservation_id  INTEGER REFERENCES reservations(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS points_log_restaurant_idx ON points_log (restaurant_id);

-- ============================================================
-- 6. CHATBOT BÉNÉFICIAIRE
-- ============================================================

-- Chaque message reçu par le chatbot : ce que le modèle a compris et avec quelle confiance.
-- L'admin corrige les messages mal compris (corrected_intent) ; ils rejoignent ensuite les
-- exemples d'entraînement (npm run chat:train) : c'est l'apprentissage actif.
CREATE TABLE IF NOT EXISTS chat_log (
  id                SERIAL PRIMARY KEY,
  user_id           INTEGER REFERENCES users(id) ON DELETE CASCADE,
  message           TEXT NOT NULL,
  intent            TEXT,                -- intention choisie
  confidence        REAL,                -- probabilité donnée par le modèle (0 à 1)
  -- intent : action exécutée / faq : réponse de la FAQ / entite : un plat cité
  -- clarification : pas sûr, on a demandé une précision / confirmation : "oui"/"non"
  handled_as        TEXT NOT NULL,
  faq_id            TEXT,
  corrected_intent  TEXT,                -- la bonne intention, choisie par l'admin
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS chat_log_created_idx ON chat_log (created_at DESC);
-- texte : message tapé / voix : message vocal transcrit par Whisper
ALTER TABLE chat_log ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'texte' CHECK (source IN ('texte', 'voix'));
