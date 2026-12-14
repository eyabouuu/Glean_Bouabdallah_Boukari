// LE CIRCUIT SMS : 1 SMS par repas, au plus proche, avec passage au suivant
//
// 1. Un restaurant publie une offre de N repas -> proposeNext(offre, N) :
//    les N bénéficiaires les PLUS PROCHES (actifs, ayant accepté les SMS, sous leur limite
//    du jour) reçoivent chacun un SMS, et UN repas est MIS DE CÔTÉ pour chacun (30 min).
//    Les repas mis de côté ne sont plus réservables sur le site : pas de conflit possible.
// 2. Réponse "OUI" -> le repas mis de côté devient une réservation + code GL-1234 par SMS.
// 3. Réponse "NON", ou 30 min sans réponse -> le repas est libéré et proposé au bénéficiaire
//    SUIVANT (le plus proche parmi ceux qui n'ont pas encore été sollicités pour cette offre).
//    S'il n'y a plus personne, le repas reste libre : réservable sur le site.
// 4. "STOP" -> plus aucun SMS ; ses repas mis de côté passent aussi au suivant.
import pool from '../db.js'
import { sendSms, logIncoming } from './sms.js'
import { msg } from './messages.js'
import { reserve, ReservationError } from './reservations.js'
import { holdPortion, releaseHold } from './stock.js'
import { normalizePhone, last8 } from '../lib/format.js'

const REPLY_MINUTES = () => Number(process.env.SMS_REPLY_MINUTES || 30)
const RADIUS_KM = () => Number(process.env.SMS_RADIUS_KM || 3)
const MAX_RECIPIENTS = () => Number(process.env.SMS_MAX_RECIPIENTS || 20)   // garde-fou par appel

// Infos d'une offre utiles pour écrire un SMS
async function offerForSms(offerId) {
  const { rows } = await pool.query(
    `SELECT o.id, o.title, o.portions_left, o.portions_held, o.pickup_start, o.pickup_end, o.status,
            r.name AS restaurant, u.latitude, u.longitude, u.email AS restaurant_email
       FROM offers o
       JOIN restaurants r ON r.user_id = o.restaurant_id
       JOIN users u ON u.id = o.restaurant_id
      WHERE o.id = $1`,
    [offerId]
  )
  return rows[0] || null
}

// Propose jusqu'à `count` repas libres de l'offre, un par bénéficiaire, aux plus proches.
// Renvoie le nombre de SMS envoyés (= nombre de repas mis de côté).
export async function proposeNext(offerId, count = 1) {
  const offer = await offerForSms(offerId)
  if (!offer || offer.status !== 'ouverte' || offer.latitude == null) return 0
  const wanted = Math.min(count, offer.portions_left, MAX_RECIPIENTS())
  if (wanted <= 0) return 0

  const minutes = REPLY_MINUTES()
  // Garde-fou : une offre de démo / de test n'est proposée qu'aux comptes de démo / de test
  // (jamais un faux repas annoncé à une vraie personne)
  const fake = String(offer.restaurant_email).match(/@glean-(demo|test).local$/)
  const sameDomain = fake ? `%${fake[0]}` : null
  // Les plus proches d'abord. On exclut ceux qui ont DÉJÀ été sollicités pour cette offre
  // (quelle que soit leur réponse : OUI, NON, pas de réponse) et ceux qui ont atteint leur limite.
  const { rows: candidates } = await pool.query(
    `SELECT u.id, u.phone, b.lang
       FROM users u
       JOIN beneficiaries b ON b.user_id = u.id
      WHERE u.status = 'actif' AND b.sms_consent AND u.phone IS NOT NULL
        AND distance_km($2, $3, u.latitude, u.longitude) <= $4
        AND NOT EXISTS (SELECT 1 FROM reservations r WHERE r.offer_id = $1 AND r.beneficiary_id = u.id)
        AND ($6::text IS NULL OR u.email LIKE $6)
        AND (SELECT COUNT(*) FROM reservations r
              WHERE r.beneficiary_id = u.id AND r.status IN ('confirmee', 'retiree')
                AND r.confirmed_at >= (date_trunc('day', NOW() AT TIME ZONE 'Africa/Tunis') AT TIME ZONE 'Africa/Tunis')
            ) < b.daily_limit
      ORDER BY distance_km($2, $3, u.latitude, u.longitude), u.id
      LIMIT $5`,
    [offerId, offer.latitude, offer.longitude, RADIUS_KM(), wanted, sameDomain]
  )

  let sent = 0
  for (const person of candidates) {
    // Mise de côté + création de la proposition dans la même transaction (tout ou rien)
    const client = await pool.connect()
    let reservationId = null
    try {
      await client.query('BEGIN')
      const held = await holdPortion(client, offerId)
      if (!held) { await client.query('ROLLBACK'); break }   // plus rien de libre (pris sur le site entre-temps)
      const { rows } = await client.query(
        `INSERT INTO reservations (offer_id, beneficiary_id, canal, status, expires_at)
         VALUES ($1, $2, 'sms', 'en_attente', NOW() + make_interval(mins => $3::int))
         ON CONFLICT DO NOTHING RETURNING id`,
        [offerId, person.id, minutes]
      )
      if (!rows[0]) { await client.query('ROLLBACK'); continue }
      reservationId = rows[0].id
      await client.query('COMMIT')
    } catch (err) {
      await client.query('ROLLBACK')
      throw err
    } finally {
      client.release()
    }
    await sendSms({
      phone: person.phone, body: msg(person.lang, 'proposition', offer, minutes), kind: 'proposition',
      userId: person.id, offerId, reservationId,
    })
    sent++
  }
  return sent
}

// À la publication : un SMS par repas
export const proposeOffer = (offerId) => proposeNext(offerId, Number.MAX_SAFE_INTEGER)

// Termine une proposition en attente (NON, délai dépassé, STOP, limite…) :
// la proposition change d'état, le repas mis de côté est libéré puis proposé au suivant.
// Renvoie true si la proposition était bien encore en attente.
export async function endProposal(reservationId, newStatus) {
  const client = await pool.connect()
  let ended = false
  let freedOffer = null
  try {
    await client.query('BEGIN')
    const { rows } = await client.query(
      `UPDATE reservations SET status = $2 WHERE id = $1 AND status = 'en_attente' RETURNING offer_id`,
      [reservationId, newStatus]
    )
    if (rows[0]) {
      ended = true
      // (une proposition créée avant la mise de côté n'avait rien de réservé : rien à libérer)
      if (await releaseHold(client, rows[0].offer_id)) freedOffer = rows[0].offer_id
    }
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
  // Le repas libéré est proposé au suivant (ou reste libre sur le site s'il n'y a personne)
  if (freedOffer) await proposeNext(freedOffer, 1)
  return ended
}

const YES = new Set(['OUI', 'OUII', 'WI', 'YES', 'OK', 'نعم', 'ايه', 'إيه'])
const NO = new Set(['NON', 'NO', 'LA', 'LE', 'لا'])
const STOP = new Set(['STOP', 'ARRET', 'ARRÊT', 'توقف'])

// Traite un SMS reçu (webhook du téléphone, Twilio, ou simulateur de l'admin)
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
    // Ses repas mis de côté passent au suivant
    const { rows } = await pool.query(
      `SELECT id FROM reservations WHERE beneficiary_id = $1 AND canal = 'sms' AND status = 'en_attente'`, [user.id])
    for (const r of rows) await endProposal(r.id, 'annulee')
    await reply('stop', 'info')
    return { action: 'stop' }
  }

  const isYes = YES.has(word)
  const isNo = NO.has(word)
  if (!isYes && !isNo) {
    await reply('aide', 'info')
    return { action: 'aide' }
  }
  if (!pending) {
    await reply('aucune', 'info')
    return { action: 'aucune' }
  }

  // Réponse arrivée après le délai (le planificateur ne l'avait pas encore traitée)
  if (new Date(pending.expires_at) < new Date()) {
    await endProposal(pending.id, 'expiree')
    await reply('expiree', 'info', { reservationId: pending.id, offerId: pending.offer_id })
    return { action: 'expiree' }
  }

  if (isNo) {
    await endProposal(pending.id, 'annulee')
    await reply('refus', 'info', { reservationId: pending.id, offerId: pending.offer_id })
    return { action: 'refus' }
  }

  try {
    const { reservation } = await reserve({ beneficiaryId: user.id, offerId: pending.offer_id, canal: 'sms' })
    const offer = await offerForSms(pending.offer_id)
    await reply('code', 'code', { reservationId: reservation.id, offerId: offer.id }, offer, reservation.pickup_code)
    return { action: 'reservee', code: reservation.pickup_code, reservationId: reservation.id }
  } catch (err) {
    if (!(err instanceof ReservationError)) throw err
    // Impossible de lui donner le repas (limite du jour atteinte entre-temps…) : il passe au suivant
    await endProposal(pending.id, 'annulee')
    const key = err.code === 'limite' ? 'limite' : 'termine'
    await reply(key, 'info', { reservationId: pending.id, offerId: pending.offer_id })
    return { action: key }
  }
}

// Tâches lancées chaque minute par le planificateur
export async function runScheduledTasks() {
  // 1. Offres dont le créneau est terminé (plus rien n'est mis de côté)
  await pool.query(
    `UPDATE offers SET status = 'expiree', portions_left = portions_left + portions_held, portions_held = 0
      WHERE status = 'ouverte' AND pickup_end < NOW()`
  )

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

  // 4. Pas de réponse dans le délai : la proposition expire et le repas passe au suivant
  const { rows: late } = await pool.query(
    `SELECT id FROM reservations WHERE status = 'en_attente' AND expires_at < NOW() ORDER BY expires_at`
  )
  let passed = 0
  for (const r of late) if (await endProposal(r.id, 'expiree')) passed++

  return { expired: passed }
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
