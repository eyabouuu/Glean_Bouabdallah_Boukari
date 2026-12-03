// RÉSERVATIONS ET CODES DE RETRAIT
//
// Une réservation confirmée = 1 portion retirée du stock + un code GL-1234
// que le bénéficiaire montre au restaurant.
import { randomInt } from 'node:crypto'
import pool from '../db.js'
import { takePortion, releasePortion, confirmHold, releaseHold } from './stock.js'
import { addPoints } from './points.js'

// Erreur "métier" : la route renvoie `status` et `message` au front
export class ReservationError extends Error {
  constructor(status, message, code) {
    super(message)
    this.status = status
    this.code = code
  }
}

// Début de la journée à Tunis (pour la limite de repas par jour)
const TODAY_START = `(date_trunc('day', NOW() AT TIME ZONE 'Africa/Tunis') AT TIME ZONE 'Africa/Tunis')`

// Nombre de repas déjà réservés aujourd'hui par ce bénéficiaire
export async function countToday(db, beneficiaryId) {
  const { rows } = await db.query(
    `SELECT COUNT(*)::int AS n FROM reservations
      WHERE beneficiary_id = $1 AND status IN ('confirmee', 'retiree')
        AND confirmed_at >= ${TODAY_START}`,
    [beneficiaryId]
  )
  return rows[0].n
}

// Code GL-1234 qui n'est utilisé par aucune autre réservation confirmée
async function newPickupCode(db) {
  for (let i = 0; i < 20; i++) {
    const code = `GL-${randomInt(1000, 10000)}`
    const { rowCount } = await db.query(
      `SELECT 1 FROM reservations WHERE pickup_code = $1 AND status = 'confirmee'`,
      [code]
    )
    if (rowCount === 0) return code
  }
  throw new Error('Impossible de générer un code de retrait unique.')
}

// Pourquoi l'offre n'est pas réservable (pour un message clair)
async function unavailableError(db, offerId) {
  const { rows } = await db.query('SELECT status, portions_left, portions_held, pickup_end FROM offers WHERE id = $1', [offerId])
  const offer = rows[0]
  if (!offer) return new ReservationError(404, 'Offre introuvable.', 'introuvable')
  if (offer.status === 'ecoulee') return new ReservationError(409, 'Cette offre est épuisée.', 'epuisee')
  // Plus rien de libre, mais des portions sont proposées par SMS : elles peuvent se libérer
  if (offer.status === 'ouverte' && new Date(offer.pickup_end) > new Date() && offer.portions_held > 0) {
    return new ReservationError(409, 'Tous les repas sont en cours de proposition par SMS. Revenez dans quelques minutes : un repas non confirmé est remis en ligne.', 'en_cours')
  }
  if (offer.status === 'retiree') return new ReservationError(409, 'Cette offre a été retirée.', 'retiree')
  return new ReservationError(409, 'Le créneau de retrait de cette offre est terminé.', 'expiree')
}

// Réserve 1 portion pour un bénéficiaire. canal = 'site' ou 'sms'.
// - Il a une proposition SMS "en_attente" pour cette offre : on CONFIRME la portion mise de
//   côté pour lui (elle l'attendait, il est donc toujours servi).
// - Sinon : on prend une portion LIBRE (jamais une portion mise de côté pour quelqu'un d'autre).
export async function reserve({ beneficiaryId, offerId, canal }) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    // Verrou sur le bénéficiaire : 2 réservations simultanées du même compte
    // passent l'une après l'autre (sinon la limite par jour pourrait être dépassée)
    const { rows: benef } = await client.query(
      'SELECT daily_limit FROM beneficiaries WHERE user_id = $1 FOR UPDATE',
      [beneficiaryId]
    )
    if (!benef[0]) throw new ReservationError(404, 'Bénéficiaire introuvable.', 'introuvable')

    const { rows: active } = await client.query(
      `SELECT id, status FROM reservations
        WHERE offer_id = $1 AND beneficiary_id = $2 AND status IN ('en_attente', 'confirmee')
        FOR UPDATE`,
      [offerId, beneficiaryId]
    )
    if (active[0]?.status === 'confirmee') {
      throw new ReservationError(409, 'Tu as déjà réservé cette offre.', 'deja')
    }

    const limit = benef[0].daily_limit
    if ((await countToday(client, beneficiaryId)) >= limit) {
      throw new ReservationError(409, `Tu as atteint ta limite de ${limit} repas pour aujourd'hui.`, 'limite')
    }

    // Le stock partagé : 1 seule requête atomique
    let offer = null
    if (active[0]?.status === 'en_attente') offer = await confirmHold(client, offerId)
    // (une proposition créée avant la mise de côté n'a rien de réservé : on prend une portion libre)
    if (!offer) offer = await takePortion(client, offerId)
    if (!offer) throw await unavailableError(client, offerId)

    const code = await newPickupCode(client)
    const { rows } = active[0]
      ? await client.query(
          `UPDATE reservations
              SET status = 'confirmee', pickup_code = $2, confirmed_at = NOW(), expires_at = NULL
            WHERE id = $1 RETURNING *`,
          [active[0].id, code]
        )
      : await client.query(
          `INSERT INTO reservations (offer_id, beneficiary_id, canal, status, pickup_code, confirmed_at)
           VALUES ($1, $2, $3, 'confirmee', $4, NOW()) RETURNING *`,
          [offerId, beneficiaryId, canal, code]
        )

    // Dernière portion partie : bonus pour le restaurant
    if (offer.status === 'ecoulee') {
      await addPoints(client, offer.restaurant_id, 'ecoulee', { offerId })
    }

    await client.query('COMMIT')
    return { reservation: rows[0], offer }
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}

// Annulation par le bénéficiaire : la portion revient dans le stock.
// Renvoie released: 'hold' quand c'était une proposition SMS (l'appelant la propose alors au suivant).
export async function cancelReservation({ beneficiaryId, reservationId }) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rows } = await client.query(
      `SELECT id, offer_id, status FROM reservations
        WHERE id = $1 AND beneficiary_id = $2 FOR UPDATE`,
      [reservationId, beneficiaryId]
    )
    const resa = rows[0]
    if (!resa) throw new ReservationError(404, 'Réservation introuvable.', 'introuvable')
    if (!['en_attente', 'confirmee'].includes(resa.status)) {
      throw new ReservationError(409, 'Cette réservation ne peut plus être annulée.', 'termine')
    }
    await client.query(`UPDATE reservations SET status = 'annulee' WHERE id = $1`, [resa.id])
    let released = null
    if (resa.status === 'confirmee') {
      await releasePortion(client, resa.offer_id)
      released = 'portion'
    } else if (await releaseHold(client, resa.offer_id)) {
      released = 'hold'
    }
    await client.query('COMMIT')
    return { id: resa.id, status: 'annulee', offerId: resa.offer_id, released }
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}

// Le restaurant saisit le code montré par le bénéficiaire : repas retiré
export async function verifyPickup({ restaurantId, code }) {
  let clean = String(code || '').trim().toUpperCase().replace(/\s/g, '')
  if (/^\d{4}$/.test(clean)) clean = `GL-${clean}`
  if (/^GL\d{4}$/.test(clean)) clean = `GL-${clean.slice(2)}`
  if (!/^GL-\d{4}$/.test(clean)) {
    throw new ReservationError(400, 'Le code doit avoir la forme GL-1234.', 'format')
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rows } = await client.query(
      `UPDATE reservations r
          SET status = 'retiree', picked_up_at = NOW()
         FROM offers o
        WHERE r.offer_id = o.id AND o.restaurant_id = $1
          AND r.pickup_code = $2 AND r.status = 'confirmee'
        RETURNING r.id, r.offer_id, r.beneficiary_id, r.pickup_code, o.title`,
      [restaurantId, clean]
    )
    const resa = rows[0]
    if (!resa) throw new ReservationError(404, 'Code invalide, déjà utilisé ou pour un autre restaurant.', 'invalide')
    await addPoints(client, restaurantId, 'retrait', { offerId: resa.offer_id, reservationId: resa.id })
    await client.query('COMMIT')
    return resa
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}
