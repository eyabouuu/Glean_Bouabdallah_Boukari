// GESTION DU STOCK PARTAGÉ
//
// Plusieurs bénéficiaires (site + SMS) peuvent viser la même portion au même moment.
// On ne fait JAMAIS "lire le stock, puis écrire stock - 1" en deux temps : entre les deux,
// quelqu'un d'autre pourrait prendre la portion. On fait une seule requête UPDATE
// conditionnelle : PostgreSQL verrouille la ligne, la 2e requête attend la 1re,
// puis re-vérifie "portions_left > 0" avant d'écrire. Résultat : jamais de stock négatif
// (et la contrainte CHECK de la table sert de filet de sécurité).

// Retire 1 portion. Renvoie l'offre mise à jour, ou null si plus rien n'est réservable.
// `db` = un client dans une transaction (BEGIN déjà fait) ou le pool.
export async function takePortion(db, offerId) {
  const { rows } = await db.query(
    `UPDATE offers
        SET portions_left = portions_left - 1,
            status = CASE WHEN portions_left - 1 = 0 THEN 'ecoulee' ELSE status END
      WHERE id = $1
        AND status = 'ouverte'
        AND portions_left > 0
        AND pickup_end > NOW()
      RETURNING id, restaurant_id, title, portions_left, portions_total, status,
                pickup_start, pickup_end`,
    [offerId]
  )
  return rows[0] || null
}

// Rend 1 portion (réservation annulée). Une offre écoulée redevient ouverte
// si son créneau n'est pas terminé.
export async function releasePortion(db, offerId) {
  const { rows } = await db.query(
    `UPDATE offers
        SET portions_left = portions_left + 1,
            status = CASE WHEN status = 'ecoulee' AND pickup_end > NOW() THEN 'ouverte' ELSE status END
      WHERE id = $1 AND portions_left < portions_total
      RETURNING id, portions_left, status`,
    [offerId]
  )
  return rows[0] || null
}
