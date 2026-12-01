// LE CIRCUIT SMS : proposition -> "OUI" -> code, avec relance au bout de 30 min
//
// 1. Un restaurant publie une offre -> proposeOffer() envoie un SMS aux bénéficiaires
//    actifs, qui ont accepté les SMS, et qui habitent à moins de SMS_RADIUS_KM.
//    Pour chacun, une réservation "en_attente" (canal sms) est créée, valable 30 min.
//    Une proposition NE bloque PAS de portion : premier qui répond OUI, premier servi.
// 2. Le bénéficiaire répond "OUI" -> handleIncomingSms() réserve la portion (stock
//    atomique) et renvoie le code GL-1234. S'il n'y a plus rien : "Offre terminée".
// 3. Pas de réponse après 30 min -> runScheduledTasks() envoie UNE relance et redonne
//    30 min. Toujours rien -> la proposition passe "expiree".
//    "STOP" -> plus aucun SMS pour ce numéro.
import pool from '../db.js'
import { sendSms, logIncoming } from './sms.js'
import { msg } from './messages.js'
import { reserve, ReservationError } from './reservations.js'
import { normalizePhone, last8 } from '../lib/format.js'

const REPLY_MINUTES = () => Number(process.env.SMS_REPLY_MINUTES || 30)
const RADIUS_KM = () => Number(process.env.SMS_RADIUS_KM || 3)
const MAX_RECIPIENTS = () => Number(process.env.SMS_MAX_RECIPIENTS || 20)

// Infos d'une offre utiles pour écrire un SMS
async function offerForSms(offerId) {
  const { rows } = await pool.query(
    `SELECT o.id, o.title, o.portions_left, o.pickup_start, o.pickup_end, o.status,
            r.name AS restaurant, u.latitude, u.longitude
       FROM offers o
       JOIN restaurants r ON r.user_id = o.restaurant_id
       JOIN users u ON u.id = o.restaurant_id
      WHERE o.id = $1`,
    [offerId]
  )
  return rows[0] || null
}

// Envoie la proposition aux bénéficiaires proches. Renvoie le nombre de SMS envoyés.
export async function proposeOffer(offerId) {
  const offer = await offerForSms(offerId)
  if (!offer || offer.status !== 'ouverte' || offer.latitude == null) return 0

  const minutes = REPLY_MINUTES()
  // Les plus proches d'abord ; on ignore ceux qui ont déjà atteint leur limite du jour
  const { rows: recipients } = await pool.query(
    `SELECT u.id, u.phone, b.lang
       FROM users u
       JOIN beneficiaries b ON b.user_id = u.id
      WHERE u.status = 'actif' AND b.sms_consent AND u.phone IS NOT NULL
        AND distance_km($2, $3, u.latitude, u.longitude) <= $4
        AND NOT EXISTS (SELECT 1 FROM reservations r
                         WHERE r.offer_id = $1 AND r.beneficiary_id = u.id
                           AND r.status IN ('en_attente', 'confirmee'))
        AND (SELECT COUNT(*) FROM reservations r
              WHERE r.beneficiary_id = u.id AND r.status IN ('confirmee', 'retiree')
                AND r.confirmed_at >= (date_trunc('day', NOW() AT TIME ZONE 'Africa/Tunis') AT TIME ZONE 'Africa/Tunis')
            ) < b.daily_limit
      ORDER BY distance_km($2, $3, u.latitude, u.longitude)
      LIMIT $5`,
    [offerId, offer.latitude, offer.longitude, RADIUS_KM(), MAX_RECIPIENTS()]
  )

  let sent = 0
  for (const person of recipients) {
    const { rows } = await pool.query(
      `INSERT INTO reservations (offer_id, beneficiary_id, canal, status, expires_at)
       VALUES ($1, $2, 'sms', 'en_attente', NOW() + make_interval(mins => $3::int))
       ON CONFLICT DO NOTHING
       RETURNING id`,
      [offerId, person.id, minutes]
    )
    if (!rows[0]) continue
    await sendSms({
      phone: person.phone,
      body: msg(person.lang, 'proposition', offer, minutes),
      kind: 'proposition',
      userId: person.id,
      offerId,
      reservationId: rows[0].id,
    })
    sent++
  }
  return sent
}

const YES = new Set(['OUI', 'OUII', 'WI', 'YES', 'OK', 'نعم', 'ايه', 'إيه'])
const STOP = new Set(['STOP', 'ARRET', 'ARRÊT', 'توقف'])

// Traite un SMS reçu (webhook Twilio ou simulateur de l'admin)
export async function handleIncomingSms(from, text) {
  const phone = normalizePhone(from) || String(from)
  const word = String(text || '').trim().toUpperCase().replace(/[.!?,;]+$/g, '')

  const { rows: found } = await pool.query(
    `SELECT u.id, u.phone, u.status, b.lang
       FROM users u JOIN beneficiaries b ON b.user_id = u.id
      WHERE RIGHT(regexp_replace(u.phone, '\\D', '', 'g'), 8) = $1
      ORDER BY u.id LIMIT 1`,
    [last8(phone)]
  )
  const user = found[0]

  // La proposition en cours (la plus récente) pour ce bénéficiaire
  const { rows: pendingRows } = user
    ? await pool.query(
        `SELECT id, offer_id, expires_at FROM reservations
          WHERE beneficiary_id = $1 AND canal = 'sms' AND status = 'en_attente'
          ORDER BY created_at DESC LIMIT 1`,
        [user.id]
      )
    : { rows: [] }
  const pending = pendingRows[0]

  await logIncoming({ phone, body: String(text || ''), userId: user?.id, reservationId: pending?.id, offerId: pending?.offer_id })

  // Numéro inconnu ou compte non actif : on n'envoie rien
  if (!user || user.status !== 'actif') return { action: 'ignore' }
  const reply = (key, kind, extra = {}, ...args) =>
    sendSms({ phone: user.phone, body: msg(user.lang, key, ...args), kind, userId: user.id, ...extra })

  if (STOP.has(word)) {
    await pool.query('UPDATE beneficiaries SET sms_consent = FALSE WHERE user_id = $1', [user.id])
    await pool.query(
      `UPDATE reservations SET status = 'annulee'
        WHERE beneficiary_id = $1 AND canal = 'sms' AND status = 'en_attente'`,
      [user.id]
    )
    await reply('stop', 'info')
    return { action: 'stop' }
  }

  if (!YES.has(word)) {
    await reply('aide', 'info')
    return { action: 'aide' }
  }

  if (!pending) {
    await reply('aucune', 'info')
    return { action: 'aucune' }
  }

  if (new Date(pending.expires_at) < new Date()) {
    await pool.query(`UPDATE reservations SET status = 'expiree' WHERE id = $1 AND status = 'en_attente'`, [pending.id])
    await reply('expiree', 'info', { reservationId: pending.id, offerId: pending.offer_id })
    return { action: 'expiree' }
  }

  try {
    const { reservation } = await reserve({ beneficiaryId: user.id, offerId: pending.offer_id, canal: 'sms' })
    const offer = await offerForSms(pending.offer_id)
    await reply('code', 'code', { reservationId: reservation.id, offerId: offer.id }, offer, reservation.pickup_code)
    return { action: 'reservee', code: reservation.pickup_code, reservationId: reservation.id }
  } catch (err) {
    if (!(err instanceof ReservationError)) throw err
    await pool.query(`UPDATE reservations SET status = 'annulee' WHERE id = $1 AND status = 'en_attente'`, [pending.id])
    const key = err.code === 'limite' ? 'limite' : 'termine'
    await reply(key, 'info', { reservationId: pending.id, offerId: pending.offer_id })
    return { action: key }
  }
}

// Tâches lancées chaque minute par le planificateur
export async function runScheduledTasks() {
  const minutes = REPLY_MINUTES()

  // 1. Offres dont le créneau est terminé
  await pool.query(`UPDATE offers SET status = 'expiree' WHERE status = 'ouverte' AND pickup_end < NOW()`)

  // 2. Propositions SMS d'une offre qui n'est plus réservable : annulées sans SMS
  await pool.query(
    `UPDATE reservations r SET status = 'annulee'
       FROM offers o
      WHERE r.offer_id = o.id AND r.status = 'en_attente' AND o.status <> 'ouverte'`
  )

  // 3. Réservations confirmées jamais retirées après la fin du créneau
  await pool.query(
    `UPDATE reservations r SET status = 'expiree'
       FROM offers o
      WHERE r.offer_id = o.id AND r.status = 'confirmee' AND o.pickup_end < NOW()`
  )

  // 4. Pas de réponse depuis 30 min et pas encore relancé : relance + 30 min de plus
  const { rows: reminders } = await pool.query(
    `WITH due AS (
       UPDATE reservations
          SET reminder_sent_at = NOW(), expires_at = NOW() + make_interval(mins => $1::int)
        WHERE status = 'en_attente' AND reminder_sent_at IS NULL AND expires_at < NOW()
        RETURNING id, offer_id, beneficiary_id
     )
     SELECT due.id, due.offer_id, u.id AS user_id, u.phone, b.lang
       FROM due
       JOIN users u ON u.id = due.beneficiary_id
       JOIN beneficiaries b ON b.user_id = due.beneficiary_id`,
    [minutes]
  )
  for (const r of reminders) {
    const offer = await offerForSms(r.offer_id)
    await sendSms({
      phone: r.phone, body: msg(r.lang, 'relance', offer, minutes), kind: 'relance',
      userId: r.user_id, offerId: r.offer_id, reservationId: r.id,
    })
  }

  // 5. Déjà relancé et toujours pas de réponse : la proposition expire
  const { rowCount: expired } = await pool.query(
    `UPDATE reservations SET status = 'expiree'
      WHERE status = 'en_attente' AND reminder_sent_at IS NOT NULL AND expires_at < NOW()`
  )

  return { reminders: reminders.length, expired }
}

// Lance runScheduledTasks() toutes les `intervalMs` millisecondes
export function startScheduler(intervalMs = 60_000) {
  let running = false
  const tick = async () => {
    if (running) return
    running = true
    try {
      await runScheduledTasks()
    } catch (err) {
      console.error('Planificateur SMS :', err.message)
    } finally {
      running = false
    }
  }
  tick()
  return setInterval(tick, intervalMs)
}
