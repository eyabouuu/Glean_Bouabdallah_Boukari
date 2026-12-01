import { Router } from 'express'
import path from 'node:path'
import pool from '../db.js'
import { requireAuth, requireAdmin } from '../middleware/auth.js'
import { UPLOAD_DIR } from '../upload.js'
import { OFFER_SELECT, toOffer, withdrawOffer } from '../services/offers.js'
import { handleIncomingSms } from '../services/smsFlow.js'
import { weekMeals } from '../services/stats.js'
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
  const [{ rows }, week] = await Promise.all([
    pool.query(
      `SELECT
         (SELECT COUNT(*)::int FROM reservations WHERE status = 'retiree') AS meals,
         (SELECT COUNT(DISTINCT beneficiary_id)::int FROM reservations WHERE status = 'retiree') AS people,
         (SELECT COUNT(*)::int FROM users WHERE role = 'restaurant' AND status = 'actif') AS restaurants,
         (SELECT COUNT(*)::int FROM users WHERE role = 'beneficiaire' AND status = 'actif') AS beneficiaries,
         (SELECT COUNT(*)::int FROM users WHERE status = 'en_attente') AS pending,
         (SELECT COUNT(*)::int FROM offers WHERE status = 'ouverte') AS open_offers,
         (SELECT COUNT(*)::int FROM sms_log WHERE direction = 'envoye') AS sms_sent,
         (SELECT COUNT(*)::int FROM sms_log WHERE direction = 'recu'
            AND UPPER(TRIM(body)) IN ('OUI', 'YES', 'OK', 'نعم')) AS sms_yes,
         (SELECT COUNT(*)::int FROM reservations WHERE canal = 'sms' AND status = 'expiree'
            AND confirmed_at IS NULL) AS sms_expired,
         (SELECT COUNT(*)::int FROM sms_log WHERE direction = 'recu'
            AND UPPER(TRIM(body)) IN ('STOP', 'ARRET', 'توقف')) AS sms_stop`
    ),
    weekMeals(null),
  ])
  const s = rows[0]
  res.json({
    meals: s.meals,
    people: s.people,
    // Estimation : une portion ≈ 0,5 kg de nourriture sauvée
    kg: Math.round(s.meals * 0.5),
    restaurants: s.restaurants,
    beneficiaries: s.beneficiaries,
    pending: s.pending,
    openOffers: s.open_offers,
    week,
    sms: { sent: s.sms_sent, yes: s.sms_yes, expired: s.sms_expired, stop: s.sms_stop },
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

export default router
