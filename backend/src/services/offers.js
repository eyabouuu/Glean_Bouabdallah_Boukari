// Lecture et mise en forme des offres + retrait d'une offre
import pool from '../db.js'
import { sendSms } from './sms.js'
import { msg } from './messages.js'
import { slot, formatKm, OFFER_LABELS } from '../lib/format.js'

export const CATEGORIES = ['Boulangerie', 'Pizzeria', 'Plats chauds', 'Salades', 'Pâtisserie', 'Autre']

// Requête de base : l'offre + le nom et la position de son restaurant.
// $1 / $2 = latitude / longitude de la personne qui regarde (ou NULL) pour la distance.
export const OFFER_SELECT = `
  SELECT o.*, r.name AS restaurant_name, u.address, u.city, u.latitude, u.longitude,
         distance_km($1::float8, $2::float8, u.latitude, u.longitude) AS distance
    FROM offers o
    JOIN restaurants r ON r.user_id = o.restaurant_id
    JOIN users u ON u.id = o.restaurant_id`

// Ligne SQL -> objet au format du mockData.js du front
export function toOffer(row, base = '') {
  return {
    id: row.id,
    title: row.title,
    restaurant: row.restaurant_name,
    restaurantId: row.restaurant_id,
    category: row.category,
    qty: row.portions_left,                 // libres : réservables sur le site
    held: row.portions_held ?? 0,           // mis de côté pour une proposition SMS (30 min)
    total: row.portions_total,
    slot: slot(row.pickup_start, row.pickup_end),
    pickupStart: row.pickup_start,
    pickupEnd: row.pickup_end,
    distance: formatKm(row.distance),
    distanceKm: row.distance == null ? null : Number(row.distance.toFixed(2)),
    allergens: row.allergens,
    tags: row.tags,
    img: row.photo_path ? `${base}/uploads/offres/${row.photo_path}` : null,
    desc: row.description || '',
    status: row.status,
    statusLabel: OFFER_LABELS[row.status],
    address: row.address,
    city: row.city,
    lat: row.latitude == null ? null : Number(row.latitude),
    lng: row.longitude == null ? null : Number(row.longitude),
    createdAt: row.created_at,
  }
}

// Position GPS d'un compte (pour calculer la distance aux offres)
export async function userPosition(userId) {
  if (!userId) return [null, null]
  const { rows } = await pool.query('SELECT latitude, longitude FROM users WHERE id = $1', [userId])
  return rows[0] ? [rows[0].latitude, rows[0].longitude] : [null, null]
}

// Retire une offre (par son restaurant, ou par l'admin si restaurantId = null).
// Toutes les réservations en cours sont annulées ; ceux qui avaient un code reçoivent un SMS.
export async function withdrawOffer(offerId, restaurantId = null) {
  const client = await pool.connect()
  let offer
  let cancelled
  try {
    await client.query('BEGIN')
    const { rows } = await client.query(
      `UPDATE offers o SET status = 'retiree', portions_left = o.portions_left + o.portions_held, portions_held = 0
         FROM restaurants r
        WHERE o.id = $1 AND r.user_id = o.restaurant_id
          AND ($2::int IS NULL OR o.restaurant_id = $2)
          AND o.status IN ('ouverte', 'ecoulee')
        RETURNING o.id, o.title, o.pickup_start, o.pickup_end, o.portions_left, r.name AS restaurant`,
      [offerId, restaurantId]
    )
    offer = rows[0]
    if (!offer) {
      const { rows: existing } = await client.query(
        'SELECT status FROM offers WHERE id = $1 AND ($2::int IS NULL OR restaurant_id = $2)',
        [offerId, restaurantId]
      )
      await client.query('ROLLBACK')
      return existing[0]
        ? { error: 409, message: 'Cette offre est déjà terminée.' }
        : { error: 404, message: 'Offre introuvable.' }
    }
    const { rows: resas } = await client.query(
      `WITH old AS (
         SELECT id, beneficiary_id, status FROM reservations
          WHERE offer_id = $1 AND status IN ('en_attente', 'confirmee') FOR UPDATE
       )
       UPDATE reservations r SET status = 'annulee'
         FROM old WHERE r.id = old.id
       RETURNING r.id, old.beneficiary_id, old.status AS old_status`,
      [offerId]
    )
    cancelled = resas
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }

  // Après la transaction : prévenir ceux qui avaient un code ET ceux à qui un repas était proposé par SMS
  for (const r of cancelled) {
    const { rows } = await pool.query(
      `SELECT u.phone, b.lang FROM users u JOIN beneficiaries b ON b.user_id = u.id WHERE u.id = $1`,
      [r.beneficiary_id]
    )
    if (!rows[0]?.phone) continue
    await sendSms({
      phone: rows[0].phone, body: msg(rows[0].lang, 'annulation', offer), kind: 'annulation',
      userId: r.beneficiary_id, offerId, reservationId: r.id,
    })
  }
  return { id: offer.id, status: 'retiree', cancelled: cancelled.length, notified: cancelled.length }
}
