// Espace restaurant : publier des offres, voir les réservations, valider les retraits,
// registre des bénéficiaires, points et récompenses (/api/restaurant)
import { Router } from 'express'
import { unlink } from 'node:fs/promises'
import pool from '../db.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { uploadOfferPhoto, uploadPhotoForAnalysis } from '../upload.js'
import { analyzePhoto, cleanPhoto } from '../services/photoAi.js'
import { OFFER_SELECT, CATEGORIES, toOffer, withdrawOffer } from '../services/offers.js'
import { verifyPickup, ReservationError } from '../services/reservations.js'
import { proposeOffer } from '../services/smsFlow.js'
import { addPoints, levelInfo, LEVELS } from '../services/points.js'
import { weekMeals } from '../services/stats.js'
import { forecastFor } from '../services/forecast.js'
import {
  baseUrl, relativeDate, shortName, maskPhone, OFFER_LABELS, RESERVATION_LABELS, CANAL_LABELS,
} from '../lib/format.js'

const router = Router()
router.use(requireAuth, requireRole('restaurant'))

// "gluten, lactose" ou '["gluten","lactose"]' ou un vrai tableau -> ['gluten', 'lactose']
function parseList(value) {
  if (value == null || value === '') return []
  let list = value
  if (typeof value === 'string') {
    try { list = value.trim().startsWith('[') ? JSON.parse(value) : value.split(',') } catch { list = value.split(',') }
  }
  if (!Array.isArray(list)) return []
  return list.map((v) => String(v).trim()).filter(Boolean).slice(0, 20)
}

function validateOffer(b) {
  if (!b.title || b.title.trim().length < 3) return 'Le titre doit faire au moins 3 caractères.'
  if (b.title.length > 120) return 'Le titre est trop long (120 caractères max).'
  if (!CATEGORIES.includes(b.category)) return `Catégorie invalide (${CATEGORIES.join(', ')}).`
  const portions = Number(b.portions)
  if (!Number.isInteger(portions) || portions < 1 || portions > 500) return 'Le nombre de portions doit être entre 1 et 500.'
  const start = new Date(b.pickupStart)
  const end = new Date(b.pickupEnd)
  if (isNaN(start) || isNaN(end)) return 'Indique le début et la fin du créneau de retrait.'
  if (end <= start) return 'La fin du créneau doit être après le début.'
  if (end <= new Date()) return 'Le créneau de retrait est déjà passé.'
  if (end - start > 12 * 3600 * 1000) return 'Le créneau de retrait ne peut pas dépasser 12 heures.'
  return ''
}

// POST /api/restaurant/offers : publier une offre (multipart, photo facultative dans "photo")
// Champs : title, description, category, portions, pickupStart, pickupEnd (ISO), allergens, tags
router.post('/offers', uploadOfferPhoto.single('photo'), async (req, res) => {
  const b = req.body || {}
  const error = validateOffer(b)
  if (error) {
    if (req.file) await unlink(req.file.path).catch(() => {})
    return res.status(400).json({ error })
  }

  // Traitement de la photo : bon sens, taille réduite, métadonnées GPS supprimées
  if (req.file) {
    try {
      await cleanPhoto(req.file.path)
    } catch {
      await unlink(req.file.path).catch(() => {})
      return res.status(400).json({ error: "La photo est illisible ou abîmée. Essayez avec une autre image." })
    }
  }

  const client = await pool.connect()
  let offerId
  try {
    await client.query('BEGIN')
    const portions = Number(b.portions)
    const { rows } = await client.query(
      `INSERT INTO offers (restaurant_id, title, description, category, allergens, tags, photo_path,
                           portions_total, portions_left, pickup_start, pickup_end)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8, $9, $10) RETURNING id`,
      [req.user.id, b.title.trim(), b.description?.trim() || null, b.category,
       parseList(b.allergens), parseList(b.tags), req.file?.filename || null,
       portions, new Date(b.pickupStart), new Date(b.pickupEnd)]
    )
    offerId = rows[0].id
    await addPoints(client, req.user.id, 'publication', { offerId })
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK')
    if (req.file) await unlink(req.file.path).catch(() => {})
    throw err
  } finally {
    client.release()
  }

  // L'offre est publiée : on prévient les bénéficiaires proches par SMS
  let notified = 0
  try {
    notified = await proposeOffer(offerId)
  } catch (err) {
    console.error('Envoi des propositions SMS impossible :', err.message)
  }

  const { rows } = await pool.query(`${OFFER_SELECT} WHERE o.id = $3`, [null, null, offerId])
  res.status(201).json({ offer: toOffer(rows[0], baseUrl(req)), notified })
})

// POST /api/restaurant/offers/analyze-photo (multipart, champ "photo")
// L'IA regarde la photo AVANT la publication et propose titre, catégorie, étiquettes et allergènes.
// La photo n'est pas enregistrée : elle reste en mémoire le temps de l'analyse.
router.post('/offers/analyze-photo', uploadPhotoForAnalysis.single('photo'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Ajoutez une photo à analyser.' })
  try {
    res.json(await analyzePhoto(req.file.buffer))
  } catch (err) {
    // Image illisible (sharp) -> 400 ; modèle pas encore chargé / pas d'internet -> 503
    if (/unsupported image format|Input buffer|corrupt|VipsJpeg|pngload/i.test(err.message)) {
      return res.status(400).json({ error: 'La photo est illisible ou abîmée.' })
    }
    console.error('Analyse photo impossible :', err.message)
    res.status(503).json({ error: "L'analyse par IA est indisponible pour le moment. Vous pouvez publier sans." })
  }
})

// GET /api/restaurant/offers : mes offres (les plus récentes d'abord)
router.get('/offers', async (req, res) => {
  const { rows } = await pool.query(
    `${OFFER_SELECT} WHERE o.restaurant_id = $3 ORDER BY o.created_at DESC`,
    [null, null, req.user.id]
  )
  const base = baseUrl(req)
  res.json(rows.map((row) => toOffer(row, base)))
})

// PATCH /api/restaurant/offers/:id/withdraw : retirer une offre
router.patch('/offers/:id/withdraw', async (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Identifiant invalide.' })
  const result = await withdrawOffer(id, req.user.id)
  if (result.error) return res.status(result.error).json({ error: result.message })
  res.json(result)
})

// GET /api/restaurant/reservations?offerId=12 : qui a réservé (format "restaurantReservations")
router.get('/reservations', async (req, res) => {
  const offerId = req.query.offerId ? Number(req.query.offerId) : null
  const { rows } = await pool.query(
    `SELECT r.id, r.status, r.canal, r.pickup_code, r.created_at, r.confirmed_at,
            o.id AS offer_id, o.title, b.first_name, b.last_name
       FROM reservations r
       JOIN offers o ON o.id = r.offer_id
       JOIN beneficiaries b ON b.user_id = r.beneficiary_id
      WHERE o.restaurant_id = $1 AND ($2::int IS NULL OR o.id = $2)
        AND r.status <> 'annulee'
      ORDER BY r.created_at DESC
      LIMIT 200`,
    [req.user.id, offerId]
  )
  res.json(rows.map((r) => ({
    id: r.id,
    who: shortName(r.first_name, r.last_name),
    offerId: r.offer_id,
    offer: r.title,
    canal: CANAL_LABELS[r.canal],
    status: RESERVATION_LABELS[r.status],
    statusKey: r.status,
    // Le restaurant ne voit pas les codes : c'est le bénéficiaire qui doit le montrer
    code: r.status === 'retiree' ? r.pickup_code : '—',
    date: relativeDate(r.confirmed_at || r.created_at),
  })))
})

// POST /api/restaurant/pickups/verify  { code: "GL-4829" } : le bénéficiaire récupère son repas
router.post('/pickups/verify', async (req, res) => {
  try {
    const resa = await verifyPickup({ restaurantId: req.user.id, code: req.body?.code })
    const { rows } = await pool.query(
      'SELECT first_name, last_name FROM beneficiaries WHERE user_id = $1',
      [resa.beneficiary_id]
    )
    res.json({
      id: resa.id,
      code: resa.pickup_code,
      offer: resa.title,
      who: rows[0] ? shortName(rows[0].first_name, rows[0].last_name) : '—',
      status: RESERVATION_LABELS.retiree,
    })
  } catch (err) {
    if (err instanceof ReservationError) return res.status(err.status).json({ error: err.message, code: err.code })
    throw err
  }
})

// GET /api/restaurant/stats : tableau de bord (format "restaurantStats")
router.get('/stats', async (req, res) => {
  const id = req.user.id
  const [{ rows: info }, { rows: totals }, week, { rows: recent }, forecast] = await Promise.all([
    pool.query('SELECT name FROM restaurants WHERE user_id = $1', [id]),
    pool.query(
      `SELECT
         (SELECT COUNT(*)::int FROM reservations r JOIN offers o ON o.id = r.offer_id
           WHERE o.restaurant_id = $1 AND r.status = 'retiree') AS meals,
         (SELECT COALESCE(SUM(portions_total - portions_left - portions_held), 0)::int FROM offers
           WHERE restaurant_id = $1 AND status <> 'retiree') AS given,
         (SELECT COALESCE(SUM(portions_total), 0)::int FROM offers
           WHERE restaurant_id = $1 AND status <> 'retiree') AS offered,
         (SELECT COALESCE(SUM(points), 0)::int FROM points_log WHERE restaurant_id = $1) AS points`,
      [id]
    ),
    weekMeals(id),
    pool.query(
      `SELECT id, title, portions_total, portions_left, portions_held, status FROM offers
        WHERE restaurant_id = $1 ORDER BY created_at DESC LIMIT 5`,
      [id]
    ),
    forecastFor(id),
  ])
  const t = totals[0]
  res.json({
    name: info[0]?.name,
    mealsGiven: t.meals,
    sellRate: t.offered ? Math.round((t.given / t.offered) * 100) : 0,
    points: t.points,
    level: levelInfo(t.points),
    // Surplus prévu demain (lissage + jour de la semaine, ou ML si meilleur) : voir services/forecast.js
    forecast,
    week,
    recent: recent.map((o) => ({
      id: o.id, title: o.title, qty: o.portions_total, left: o.portions_left, held: o.portions_held, status: OFFER_LABELS[o.status],
    })),
  })
})

// GET /api/restaurant/registry : bénéficiaires inscrits autour du restaurant (format "registry")
// Les numéros sont masqués : le restaurant n'en a pas besoin, les SMS passent par Glean.
router.get('/registry', async (req, res) => {
  const radius = Number(process.env.REGISTRY_RADIUS_KM || 10)
  const { rows } = await pool.query(
    `SELECT u.id, u.phone, u.city, u.address, u.status, b.first_name, b.last_name, b.lang, b.sms_consent,
            distance_km(me.latitude, me.longitude, u.latitude, u.longitude) AS dist
       FROM users u
       JOIN beneficiaries b ON b.user_id = u.id
       JOIN users me ON me.id = $1
      WHERE u.status IN ('actif', 'en_attente')
        AND distance_km(me.latitude, me.longitude, u.latitude, u.longitude) <= $2
      ORDER BY dist`,
    [req.user.id, radius]
  )
  res.json(rows.map((r) => ({
    id: r.id,
    name: shortName(r.first_name, r.last_name),
    phone: maskPhone(r.phone),
    lang: r.lang,
    zone: r.address || r.city,
    dist: Number(r.dist.toFixed(1)),
    consent: r.sms_consent,
    status: r.status === 'actif' ? 'validé' : 'en attente',
  })))
})

// GET /api/restaurant/points : points, niveau, historique et classement
router.get('/points', async (req, res) => {
  const [{ rows: total }, { rows: log }, { rows: board }] = await Promise.all([
    pool.query('SELECT COALESCE(SUM(points), 0)::int AS p FROM points_log WHERE restaurant_id = $1', [req.user.id]),
    pool.query(
      `SELECT reason, points, created_at FROM points_log
        WHERE restaurant_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [req.user.id]
    ),
    pool.query(
      `SELECT rest.name, COUNT(r.id)::int AS meals
         FROM restaurants rest
         JOIN users u ON u.id = rest.user_id AND u.status = 'actif'
         LEFT JOIN offers o ON o.restaurant_id = rest.user_id
         LEFT JOIN reservations r ON r.offer_id = o.id AND r.status = 'retiree'
        GROUP BY rest.user_id, rest.name
        ORDER BY meals DESC, rest.name
        LIMIT 5`
    ),
  ])
  const points = total[0].p
  res.json({
    points,
    level: levelInfo(points),
    levels: LEVELS,
    pointsLog: log.map((l) => ({ a: l.reason, p: l.points, t: relativeDate(l.created_at) })),
    leaderboard: board,
  })
})

export default router
