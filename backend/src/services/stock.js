// GESTION DU STOCK PARTAGÉ (site + SMS)
//
// Le stock d'une offre a deux compteurs :
//   portions_left  = portions LIBRES : réservables sur le site
//   portions_held  = portions MISES DE CÔTÉ pour un bénéficiaire prévenu par SMS
//                    (il a 30 min pour répondre OUI ; personne d'autre ne peut les prendre)
//   total - left - held = portions déjà réservées (confirmées ou retirées)
//
// Pourquoi mettre de côté ? Sans ça, avec 2 plats et 2 SMS envoyés, deux clients du site
// pourraient tout prendre pendant que les personnes SMS réfléchissent : leur "OUI" tomberait
// sur un stock vide. Mettre de côté = réservation temporaire avec expiration (comme une place
// de cinéma bloquée pendant le paiement).
//
// Règle d'or : on ne fait JAMAIS "lire le stock, puis écrire" en deux temps. Chaque opération
// est UNE requête UPDATE conditionnelle : PostgreSQL verrouille la ligne, la 2e requête attend
// la 1re puis re-vérifie la condition. Jamais de stock négatif ou en double, et la contrainte
// CHECK de la table (left + held <= total) sert de filet de sécurité.
//
// `db` = un client dans une transaction (BEGIN déjà fait) ou le pool.

const RETURNING = `RETURNING id, restaurant_id, title, portions_left, portions_held, portions_total, status, pickup_start, pickup_end`
// L'offre est "écoulée" quand il ne reste plus rien de libre NI de mis de côté
const STATUS_AFTER = (left, held) => `CASE WHEN ${left} = 0 AND ${held} = 0 THEN 'ecoulee' ELSE status END`

// SITE : prend 1 portion LIBRE. null si aucune portion libre (même s'il en reste de côté).
export async function takePortion(db, offerId) {
  const { rows } = await db.query(
    `UPDATE offers
        SET portions_left = portions_left - 1,
            status = ${STATUS_AFTER('portions_left - 1', 'portions_held')}
      WHERE id = $1 AND status = 'ouverte' AND portions_left > 0 AND pickup_end > NOW()
      ${RETURNING}`,
    [offerId]
  )
  return rows[0] || null
}

// SMS : met 1 portion libre de côté pour une proposition. null s'il n'y a plus rien de libre.
export async function holdPortion(db, offerId) {
  const { rows } = await db.query(
    `UPDATE offers
        SET portions_left = portions_left - 1, portions_held = portions_held + 1
      WHERE id = $1 AND status = 'ouverte' AND portions_left > 0 AND pickup_end > NOW()
      ${RETURNING}`,
    [offerId]
  )
  return rows[0] || null
}

// SMS "OUI" : la portion mise de côté devient réservée. null si rien n'était de côté.
export async function confirmHold(db, offerId) {
  const { rows } = await db.query(
    `UPDATE offers
        SET portions_held = portions_held - 1,
            status = ${STATUS_AFTER('portions_left', 'portions_held - 1')}
      WHERE id = $1 AND status = 'ouverte' AND portions_held > 0 AND pickup_end > NOW()
      ${RETURNING}`,
    [offerId]
  )
  return rows[0] || null
}

// SMS "NON" ou 30 min sans réponse : la portion mise de côté redevient libre
// (juste après, smsFlow la propose au bénéficiaire suivant, ou elle reste sur le site).
export async function releaseHold(db, offerId) {
  const { rows } = await db.query(
    `UPDATE offers
        SET portions_held = portions_held - 1, portions_left = portions_left + 1
      WHERE id = $1 AND portions_held > 0
      ${RETURNING}`,
    [offerId]
  )
  return rows[0] || null
}

// Annulation d'une réservation CONFIRMÉE : la portion redevient libre.
// Une offre écoulée redevient ouverte si son créneau n'est pas terminé.
export async function releasePortion(db, offerId) {
  const { rows } = await db.query(
    `UPDATE offers
        SET portions_left = portions_left + 1,
            status = CASE WHEN status = 'ecoulee' AND pickup_end > NOW() THEN 'ouverte' ELSE status END
      WHERE id = $1 AND portions_left + portions_held < portions_total
      ${RETURNING}`,
    [offerId]
  )
  return rows[0] || null
}
