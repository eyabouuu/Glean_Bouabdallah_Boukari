// Espace bénéficiaire : profil et réservations (/api/me)
import { Router } from 'express'
import pool from '../db.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { reserve, cancelReservation, countToday, ReservationError } from '../services/reservations.js'
import { proposeNext } from '../services/smsFlow.js'
import express from 'express'
import { chat } from '../services/chat/dialog.js'
import { transcribe, AudioError } from '../services/chat/speech.js'
import { normalizePhone, relativeDate, slot, baseUrl, RESERVATION_LABELS, CANAL_LABELS } from '../lib/format.js'

const router = Router()
router.use(requireAuth, requireRole('beneficiaire'))

// Transforme une ReservationError en réponse HTTP propre
function sendError(res, err) {
  if (err instanceof ReservationError) return res.status(err.status).json({ error: err.message, code: err.code })
  throw err
}

// GET /api/me : profil du bénéficiaire connecté
router.get('/', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT u.id, u.email, u.phone, u.address, u.city, u.status, u.validated_at,
            b.first_name, b.last_name, b.lang, b.sms_consent, b.consent_at, b.daily_limit,
            (SELECT COUNT(*)::int FROM reservations r
              WHERE r.beneficiary_id = u.id AND r.status = 'retiree') AS meals_received
       FROM users u JOIN beneficiaries b ON b.user_id = u.id
      WHERE u.id = $1`,
    [req.user.id]
  )
  const p = rows[0]
  res.json({
    id: p.id,
    name: `${p.first_name} ${p.last_name}`,
    firstName: p.first_name,
    lastName: p.last_name,
    email: p.email,
    phone: p.phone,
    zone: [p.city, p.address].filter(Boolean).join(', '),
    lang: p.lang,
    validated: p.status === 'actif',
    validatedOn: p.validated_at,
    consent: p.sms_consent,
    consentOn: p.consent_at,
    mealsReceived: p.meals_received,
    dailyLimit: p.daily_limit,
    todayCount: await countToday(pool, p.id),
  })
})

// PATCH /api/me : langue des SMS, consentement SMS, téléphone
router.patch('/', async (req, res) => {
  const { lang, smsConsent, phone } = req.body || {}
  if (lang !== undefined && !['fr', 'ar'].includes(lang)) {
    return res.status(400).json({ error: 'Langue invalide (fr ou ar).' })
  }
  if (phone !== undefined && !/^\+?\d{8,15}$/.test(String(phone).replace(/[\s.-]/g, ''))) {
    return res.status(400).json({ error: 'Numéro de téléphone invalide.' })
  }
  if (lang !== undefined) {
    await pool.query('UPDATE beneficiaries SET lang = $1 WHERE user_id = $2', [lang, req.user.id])
  }
  if (smsConsent !== undefined) {
    const on = smsConsent === true || smsConsent === 'true'
    await pool.query(
      `UPDATE beneficiaries SET sms_consent = $1, consent_at = CASE WHEN $1 THEN NOW() ELSE consent_at END
        WHERE user_id = $2`,
      [on, req.user.id]
    )
  }
  if (phone !== undefined) {
    await pool.query('UPDATE users SET phone = $1 WHERE id = $2', [normalizePhone(phone), req.user.id])
  }
  res.json({ ok: true })
})

// GET /api/me/reservations : historique (format du mock "reservations")
router.get('/reservations', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT r.*, o.title, o.pickup_start, o.pickup_end, o.photo_path, o.category, rest.name AS restaurant
       FROM reservations r
       JOIN offers o ON o.id = r.offer_id
       JOIN restaurants rest ON rest.user_id = o.restaurant_id
      WHERE r.beneficiary_id = $1
      ORDER BY r.created_at DESC`,
    [req.user.id]
  )
  const base = baseUrl(req)
  res.json(rows.map((r) => ({
    id: r.id,
    offerId: r.offer_id,
    offer: r.title,
    restaurant: r.restaurant,
    category: r.category,
    img: r.photo_path ? `${base}/uploads/offres/${r.photo_path}` : null,
    slot: slot(r.pickup_start, r.pickup_end),
    canal: CANAL_LABELS[r.canal],
    status: RESERVATION_LABELS[r.status],
    statusKey: r.status,
    code: ['confirmee', 'retiree'].includes(r.status) ? r.pickup_code : '—',
    date: relativeDate(r.confirmed_at || r.created_at),
    createdAt: r.created_at,
    minutesLeft: r.status === 'en_attente' && r.expires_at
      ? Math.max(0, Math.ceil((new Date(r.expires_at) - Date.now()) / 60000))
      : undefined,
  })))
})

// POST /api/me/reservations  { offerId } : réserver depuis le site
router.post('/reservations', async (req, res) => {
  const offerId = Number(req.body?.offerId)
  if (!Number.isInteger(offerId)) return res.status(400).json({ error: 'offerId manquant.' })
  try {
    const { reservation, offer } = await reserve({ beneficiaryId: req.user.id, offerId, canal: 'site' })
    res.status(201).json({
      id: reservation.id,
      offerId,
      code: reservation.pickup_code,
      status: RESERVATION_LABELS[reservation.status],
      slot: slot(offer.pickup_start, offer.pickup_end),
      qtyLeft: offer.portions_left,
      held: offer.portions_held,
    })
  } catch (err) {
    sendError(res, err)
  }
})

// DELETE /api/me/reservations/:id : annuler (la portion revient dans le stock)
router.delete('/reservations/:id', async (req, res) => {
  const reservationId = Number(req.params.id)
  if (!Number.isInteger(reservationId)) return res.status(400).json({ error: 'Identifiant invalide.' })
  try {
    const result = await cancelReservation({ beneficiaryId: req.user.id, reservationId })
    // Il annule une proposition SMS : le repas mis de côté passe au bénéficiaire suivant
    if (result.released === 'hold') await proposeNext(result.offerId, 1)
    res.json(result)
  } catch (err) {
    sendError(res, err)
  }
})

// POST /api/me/chat  { message } ou { action } (bouton cliqué) : l'assistant Glean
// Garde-fou : 20 messages par minute et par bénéficiaire
const chatHits = new Map()
function tooManyMessages(userId) {
  const now = Date.now()
  const hits = (chatHits.get(userId) || []).filter((t) => now - t < 60_000)
  if (hits.length >= 20) return true
  chatHits.set(userId, [...hits, now])
  return false
}
const profile = async (userId) => (await pool.query('SELECT first_name, lang FROM beneficiaries WHERE user_id = $1', [userId])).rows[0] || {}

router.post('/chat', async (req, res) => {
  if (tooManyMessages(req.user.id)) return res.status(429).json({ error: 'Trop de messages. Attendez une minute.' })

  const message = typeof req.body?.message === 'string' ? req.body.message : ''
  const action = req.body?.action && typeof req.body.action === 'object' ? req.body.action : null
  if (message.length > 300) return res.status(400).json({ error: 'Message trop long (300 caractères maximum).' })
  const p = await profile(req.user.id)
  res.json(await chat({
    userId: req.user.id, firstName: p.first_name || '', lang: p.lang,
    message, action, base: baseUrl(req),
  }))
})

// POST /api/me/chat/voice?lang=fr|ar  (corps : fichier WAV, 15 s max)
// Whisper transcrit la voix en texte, puis le texte suit le même chemin qu'un message tapé.
router.post('/chat/voice', express.raw({ type: ['audio/wav', 'audio/x-wav', 'application/octet-stream'], limit: '1mb' }), async (req, res) => {
  if (tooManyMessages(req.user.id)) return res.status(429).json({ error: 'Trop de messages. Attendez une minute.' })
  if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ error: 'Aucun son reçu.' })
  const p = await profile(req.user.id)
  const lang = ['fr', 'ar'].includes(req.query.lang) ? req.query.lang : (p.lang === 'ar' ? 'ar' : 'fr')
  let transcript
  try {
    transcript = await transcribe(req.body, lang)
  } catch (err) {
    if (err instanceof AudioError) return res.status(400).json({ error: err.message })
    throw err
  }
  if (!transcript.text) return res.status(400).json({ error: "Je n'ai rien compris. Parlez un peu plus fort, près du micro." })
  const reply = await chat({
    userId: req.user.id, firstName: p.first_name || '', lang: p.lang,
    message: transcript.text.slice(0, 300), base: baseUrl(req), source: 'voix',
  })
  res.json({ transcript: transcript.text, seconds: transcript.seconds, ...reply })
})

export default router
