// Statistiques partagées par les tableaux de bord admin et restaurant
import pool from '../db.js'

const DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']

// Repas retirés sur les 7 derniers jours : [{ d: 'Lun', v: 5 }, ...]
// restaurantId = null -> toute la plateforme
export async function weekMeals(restaurantId = null) {
  const { rows } = await pool.query(
    `SELECT EXTRACT(ISODOW FROM d)::int AS dow, COUNT(p.picked_up_at)::int AS v
       FROM generate_series(
              (NOW() AT TIME ZONE 'Africa/Tunis')::date - 6,
              (NOW() AT TIME ZONE 'Africa/Tunis')::date,
              interval '1 day') AS d
       LEFT JOIN (
         SELECT r.picked_up_at FROM reservations r JOIN offers o ON o.id = r.offer_id
          WHERE r.status = 'retiree' AND ($1::int IS NULL OR o.restaurant_id = $1)
       ) p ON (p.picked_up_at AT TIME ZONE 'Africa/Tunis')::date = d::date
      GROUP BY d ORDER BY d`,
    [restaurantId]
  )
  return rows.map((r) => ({ d: DAYS[r.dow - 1], v: r.v }))
}

