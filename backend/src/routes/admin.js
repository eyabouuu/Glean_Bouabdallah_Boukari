import { Router } from 'express'
import path from 'node:path'
import pool from '../db.js'
import { requireAuth, requireAdmin } from '../middleware/auth.js'
import { UPLOAD_DIR } from '../upload.js'
import { OFFER_SELECT, toOffer, withdrawOffer } from '../services/offers.js'
import { handleIncomingSms } from '../services/smsFlow.js'
import { provider, gatewayRequest } from '../services/sms.js'
import { readFile } from 'node:fs/promises'
import { loadClassifier, MODEL_FILE } from '../services/classifier.js'
import { MODEL_ID } from '../services/clip.js'
import { DISHES, NOT_FOOD, dishById } from '../services/dishes.js'

const METRICS_FILE = path.join(path.dirname(MODEL_FILE), 'metrics.json')
import { weekMeals } from '../services/stats.js'
import { forecastOverview } from '../services/forecast.js'
import fs from 'node:fs'
import { CHAT_METRICS_FILE } from '../services/chat/model.js'
import { INTENT_LABELS } from '../services/chat/dialog.js'
import { baseUrl, relativeDate, shortName } from '../lib/format.js'

const router = Router()

// Toutes les routes de ce fichier sont réservées aux admins connectés
router.use(requireAuth, requireAdmin)

// Partie commune des requêtes : un compte avec ses infos bénéficiaire ou restaurant
const ACCOUNT_SELECT = `
  SELECT u.id, u.role, u.email, u.phone, u.city, u.status, u.created_at,
         b.first_name, b.last_name, b.cin, b.proof_type, b.proof_name, b.proof_mime,
         r.name AS restaurant_name, r.manager_name, r.tax_id, r.opening_hours
    FROM users u
    LEFT JOIN beneficiaries b ON b.user_id = u.id
    LEFT JOIN restaurants r ON r.user_id = u.id`

const PROOF_LABELS = { carte_etudiant: 'Carte étudiant', cin: 'CIN', autre: 'Autre document officiel' }

function displayName(row) {
  return row.role === 'beneficiaire' ? `${row.first_name} ${row.last_name}` : row.restaurant_name
}

// Met une ligne SQL au format attendu par le tableau de bord
function toPending(row) {
  const isBenef = row.role === 'beneficiaire'
  return {
    id: row.id,
    role: row.role,
    name: displayName(row),
    email: row.email,
    phone: row.phone,
    city: row.city,
    date: row.created_at,
    details: isBenef
      ? { CIN: row.cin, 'Type de justificatif': PROOF_LABELS[row.proof_type] || row.proof_type }
      : { Responsable: row.manager_name, 'Matricule fiscal': row.tax_id, Horaires: row.opening_hours || '—' },
    proof: isBenef
      ? { name: row.proof_name, type: row.proof_mime === 'application/pdf' ? 'pdf' : 'image' }
      : null,
  }
}

// GET /api/admin/pending : inscriptions à vérifier
router.get('/pending', async (req, res) => {
  const { rows } = await pool.query(
    `${ACCOUNT_SELECT} WHERE u.status = 'en_attente' ORDER BY u.created_at`
  )
  res.json(rows.map(toPending))
})

// GET /api/admin/users : comptes validés (actifs ou suspendus)
router.get('/users', async (req, res) => {
  const { rows } = await pool.query(
    `${ACCOUNT_SELECT} WHERE u.role <> 'admin' AND u.status IN ('actif', 'suspendu')
      ORDER BY u.created_at DESC`
  )
  res.json(rows.map((row) => ({
    id: row.id,
    role: row.role,
    name: displayName(row),
    email: row.email,
    city: row.city,
    joined: row.created_at,
    status: row.status,
  })))
})

// PATCH /api/admin/accounts/:id/status : valider, refuser, suspendre ou réactiver
router.patch('/accounts/:id/status', async (req, res) => {
  const { status } = req.body || {}
  if (!['actif', 'refuse', 'suspendu'].includes(status)) {
    return res.status(400).json({ error: 'Statut invalide.' })
  }
  const { rows } = await pool.query(
    `UPDATE users
        SET status = $1,
            validated_at = CASE WHEN $1 = 'actif' THEN COALESCE(validated_at, NOW()) ELSE validated_at END
      WHERE id = $2 AND role <> 'admin' RETURNING id, status`,
    [status, req.params.id]
  )
  if (!rows[0]) return res.status(404).json({ error: 'Compte introuvable.' })
  res.json(rows[0])
})

// GET /api/admin/accounts/:id/proof : le fichier justificatif (réservé aux admins)
router.get('/accounts/:id/proof', async (req, res) => {
  const { rows } = await pool.query(
    'SELECT proof_path, proof_mime FROM beneficiaries WHERE user_id = $1',
    [req.params.id]
  )
  if (!rows[0]) return res.status(404).json({ error: 'Justificatif introuvable.' })
  res.type(rows[0].proof_mime)
  res.sendFile(path.join(UPLOAD_DIR, path.basename(rows[0].proof_path)))
})

// GET /api/admin/stats : chiffres du tableau de bord (format "adminStats")
router.get('/stats', async (req, res) => {
  const TODAY = `(date_trunc('day', NOW() AT TIME ZONE 'Africa/Tunis') AT TIME ZONE 'Africa/Tunis')`
  const [{ rows }, week, { rows: recent }, { rows: top }] = await Promise.all([
    pool.query(
      `SELECT
         (SELECT COUNT(*)::int FROM reservations WHERE status = 'retiree') AS meals,
         (SELECT COUNT(*)::int FROM reservations WHERE status = 'retiree' AND picked_up_at >= ${TODAY}) AS meals_today,
         (SELECT COUNT(DISTINCT beneficiary_id)::int FROM reservations WHERE status = 'retiree') AS people,
         (SELECT COUNT(*)::int FROM users WHERE role = 'restaurant' AND status = 'actif') AS restaurants,
         (SELECT COUNT(*)::int FROM users WHERE role = 'beneficiaire' AND status = 'actif') AS beneficiaries,
         (SELECT COUNT(*)::int FROM users WHERE role = 'beneficiaire' AND status = 'en_attente') AS pending_benef,
         (SELECT COUNT(*)::int FROM users WHERE role = 'restaurant' AND status = 'en_attente') AS pending_resto,
         (SELECT COUNT(*)::int FROM offers WHERE status = 'ouverte' AND pickup_end > NOW()) AS open_offers,
         (SELECT COALESCE(SUM(portions_left), 0)::int FROM offers WHERE status = 'ouverte' AND pickup_end > NOW()) AS open_portions,
         (SELECT COALESCE(SUM(portions_held), 0)::int FROM offers WHERE status = 'ouverte' AND pickup_end > NOW()) AS held_portions,
         (SELECT COUNT(*)::int FROM reservations WHERE status = 'confirmee') AS to_pickup,
         -- Entonnoir SMS : propositions envoyées -> OUI reçus -> codes envoyés ; à côté : expirées et STOP
         (SELECT COUNT(*)::int FROM sms_log WHERE kind = 'proposition') AS sms_proposals,
         (SELECT COUNT(*)::int FROM sms_log WHERE direction = 'recu'
            AND UPPER(TRIM(body)) IN ('OUI', 'YES', 'OK', 'نعم')) AS sms_yes,
         (SELECT COUNT(*)::int FROM sms_log WHERE kind = 'code') AS sms_codes,
         (SELECT COUNT(*)::int FROM reservations WHERE canal = 'sms' AND status = 'expiree'
            AND confirmed_at IS NULL) AS sms_expired,
         (SELECT COUNT(*)::int FROM sms_log WHERE direction = 'recu'
            AND UPPER(TRIM(body)) IN ('STOP', 'ARRET', 'توقف')) AS sms_stop,
         (SELECT COUNT(*)::int FROM sms_log WHERE status = 'echec') AS sms_failed`
    ),
    weekMeals(null),
    // Les 8 dernières réservations (confirmées, retirées, annulées ou expirées)
    pool.query(
      `SELECT r.id, r.status, r.canal, COALESCE(r.picked_up_at, r.confirmed_at, r.created_at) AS at,
              b.first_name, b.last_name, o.title, rest.name AS restaurant
         FROM reservations r
         JOIN beneficiaries b ON b.user_id = r.beneficiary_id
         JOIN offers o ON o.id = r.offer_id
         JOIN restaurants rest ON rest.user_id = o.restaurant_id
        WHERE r.status <> 'en_attente'
        ORDER BY at DESC LIMIT 8`
    ),
    // Les restaurants qui ont donné le plus de repas
    pool.query(
      `SELECT rest.name, COUNT(r.id)::int AS meals
         FROM restaurants rest
         JOIN users u ON u.id = rest.user_id AND u.status = 'actif'
         LEFT JOIN offers o ON o.restaurant_id = rest.user_id
         LEFT JOIN reservations r ON r.offer_id = o.id AND r.status = 'retiree'
        GROUP BY rest.user_id, rest.name
        ORDER BY meals DESC, rest.name LIMIT 5`
    ),
  ])
  const s = rows[0]
  res.json({
    meals: s.meals,
    mealsToday: s.meals_today,
    people: s.people,
    // Estimation : une portion ≈ 0,5 kg de nourriture sauvée
    kg: Math.round(s.meals * 0.5),
    restaurants: s.restaurants,
    beneficiaries: s.beneficiaries,
    pending: s.pending_benef + s.pending_resto,
    pendingBeneficiaries: s.pending_benef,
    pendingRestaurants: s.pending_resto,
    openOffers: s.open_offers,
    openPortions: s.open_portions,
    heldPortions: s.held_portions,
    toPickup: s.to_pickup,
    week,
    sms: {
      proposals: s.sms_proposals, yes: s.sms_yes, codes: s.sms_codes,
      expired: s.sms_expired, stop: s.sms_stop, failed: s.sms_failed,
      // compatibilité avec l'ancien format
      sent: s.sms_proposals,
    },
    recent: recent.map((r) => ({
      id: r.id,
      who: shortName(r.first_name, r.last_name),
      offer: r.title,
      restaurant: r.restaurant,
      canal: r.canal === 'sms' ? 'SMS' : 'Site',
      status: { confirmee: 'confirmée', retiree: 'retirée', annulee: 'annulée', expiree: 'expirée' }[r.status],
      date: relativeDate(r.at),
    })),
    topRestaurants: top,
  })
})

// GET /api/admin/sms?limit=100 : journal des SMS (format "smsLog")
router.get('/sms', async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 100, 500)
  const { rows } = await pool.query(
    `SELECT s.*, b.first_name, b.last_name, r.name AS restaurant_name
       FROM sms_log s
       LEFT JOIN beneficiaries b ON b.user_id = s.user_id
       LEFT JOIN restaurants r ON r.user_id = s.user_id
      ORDER BY s.created_at DESC, s.id DESC
      LIMIT $1`,
    [limit]
  )
  const STATUS = { livre: 'livré', echec: 'échec', en_attente: 'en attente' }
  res.json(rows.map((s) => ({
    id: s.id,
    dir: s.direction === 'envoye' ? 'envoyé' : 'reçu',
    who: s.first_name ? shortName(s.first_name, s.last_name) : s.restaurant_name || s.phone,
    phone: s.phone,
    kind: s.kind,
    text: s.body,
    status: STATUS[s.status],
    offerId: s.offer_id,
    reservationId: s.reservation_id,
    date: relativeDate(s.created_at),
    createdAt: s.created_at,
  })))
})

// GET /api/admin/ai : l'IA photo — modèle entraîné (transfer learning) et ses résultats d'évaluation
router.get('/ai', async (req, res) => {
  const clf = loadClassifier()
  let metrics = null
  try { metrics = JSON.parse(await readFile(METRICS_FILE, 'utf8')) } catch { /* pas encore évalué */ }
  res.json({
    clip: { model: MODEL_ID, zeroShotDishes: DISHES.length, notFood: NOT_FOOD.length },
    classifier: clf && {
      type: clf.type,
      classes: clf.classes.map((id) => ({ id, name: dishById.get(id)?.fr || id })),
      examples: clf.examples,
      trainedOn: clf.trainedOn,
      trainedAt: clf.trainedAt,
      hyperparameters: clf.hyperparameters,
      parameters: clf.classes.length * clf.mean.length + clf.classes.length,
    },
    metrics,
  })
})

// GET /api/admin/sms/status : quel fournisseur est utilisé, et le téléphone répond-il ?
router.get('/sms/status', async (req, res) => {
  const p = provider()
  if (p !== 'android') return res.json({ provider: p, real: p === 'twilio', gateway: null })
  try {
    await gatewayRequest('GET', '/health')
    res.json({ provider: p, real: true, gateway: { ok: true } })
  } catch (err) {
    res.json({ provider: p, real: true, gateway: { ok: false, error: err.message } })
  }
})

// POST /api/admin/sms/simulate  { from: "+21620123482", body: "OUI" }
// Simule la réponse d'un bénéficiaire (démo sans vrai fournisseur SMS)
router.post('/sms/simulate', async (req, res) => {
  const { from, body } = req.body || {}
  if (!from || body == null) return res.status(400).json({ error: 'Champs from et body requis.' })
  res.json(await handleIncomingSms(from, body))
})

// GET /api/admin/offers?status=ouverte : toutes les offres, pour la modération
router.get('/offers', async (req, res) => {
  const status = req.query.status || null
  const { rows } = await pool.query(
    `${OFFER_SELECT} WHERE ($3::text IS NULL OR o.status = $3) ORDER BY o.created_at DESC LIMIT 300`,
    [null, null, status]
  )
  const base = baseUrl(req)
  res.json(rows.map((row) => toOffer(row, base)))
})

// PATCH /api/admin/offers/:id/withdraw : retirer une offre (contenu inapproprié, etc.)
router.patch('/offers/:id/withdraw', async (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Identifiant invalide.' })
  const result = await withdrawOffer(id, null)
  if (result.error) return res.status(result.error).json({ error: result.message })
  res.json(result)
})

// ---- Chatbot : métriques du modèle + messages mal compris (apprentissage actif) ----

// GET /api/admin/forecast : méthode de prévision du surplus, erreur mesurée, état du ML
router.get('/forecast', async (req, res) => {
  res.json(await forecastOverview())
})

// GET /api/admin/chat : métriques + derniers messages, les moins sûrs d'abord
router.get('/chat', async (req, res) => {
  let metrics = null
  try { metrics = JSON.parse(fs.readFileSync(CHAT_METRICS_FILE, 'utf8')) } catch { /* pas encore entraîné */ }
  const [{ rows: stats }, { rows: logs }] = await Promise.all([
    pool.query(`SELECT COUNT(*)::int AS total,
                        COUNT(*) FILTER (WHERE handled_as = 'clarification')::int AS unclear,
                        COUNT(*) FILTER (WHERE corrected_intent IS NOT NULL)::int AS corrected
                   FROM chat_log`),
    pool.query(`SELECT id, message, intent, confidence, handled_as, corrected_intent, created_at
                   FROM chat_log WHERE handled_as <> 'confirmation'
                  ORDER BY (corrected_intent IS NULL) DESC, confidence NULLS FIRST, created_at DESC LIMIT 50`),
  ])
  res.json({ metrics, intents: Object.keys(INTENT_LABELS).map((id) => ({ id, label: INTENT_LABELS[id].fr })), stats: stats[0], logs })
})

// PATCH /api/admin/chat/logs/:id  { intent } : l'admin indique la bonne intention
router.patch('/chat/logs/:id', async (req, res) => {
  const id = Number(req.params.id)
  const intent = req.body?.intent
  if (!Number.isInteger(id) || !(intent in INTENT_LABELS)) return res.status(400).json({ error: 'Intention inconnue.' })
  const { rowCount } = await pool.query('UPDATE chat_log SET corrected_intent = $2 WHERE id = $1', [id, intent])
  if (!rowCount) return res.status(404).json({ error: 'Message introuvable.' })
  res.json({ id, corrected: intent })
})

export default router
