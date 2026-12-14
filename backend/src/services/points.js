// POINTS ET RÉCOMPENSES DES RESTAURANTS

export const POINTS = {
  publication: { points: 5, reason: 'Offre publiée' },
  retrait: { points: 10, reason: 'Repas retiré' },
  ecoulee: { points: 20, reason: 'Offre entièrement écoulée' },
}

export const LEVELS = [
  { name: 'Bronze', min: 0 },
  { name: 'Argent', min: 300 },
  { name: 'Or', min: 600 },
  { name: 'Platine', min: 1000 },
]

// Ajoute des points au restaurant. `db` = client de transaction ou pool.
// Le bonus "offre écoulée" n'est donné qu'une fois par offre (sinon annuler puis
// re-réserver la dernière portion ferait gagner des points en boucle).
export async function addPoints(db, restaurantId, kind, { offerId = null, reservationId = null } = {}) {
  const { points, reason } = POINTS[kind]
  await db.query(
    `INSERT INTO points_log (restaurant_id, points, reason, offer_id, reservation_id)
     SELECT $1, $2, $3, $4, $5
      WHERE $6::text <> 'ecoulee' OR NOT EXISTS (
        SELECT 1 FROM points_log WHERE offer_id = $4 AND reason = $3)`,
    [restaurantId, points, reason, offerId, reservationId, kind]
  )
}

// Niveau actuel, niveau suivant et % de progression (même calcul que levelInfo du front)
export function levelInfo(points) {
  const idx = LEVELS.findLastIndex((l) => points >= l.min)
  const cur = LEVELS[idx]
  const next = LEVELS[idx + 1] || null
  const pct = next ? Math.round(((points - cur.min) / (next.min - cur.min)) * 100) : 100
  return { idx, cur, next, pct }
}
