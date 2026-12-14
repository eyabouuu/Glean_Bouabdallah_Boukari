import jwt from 'jsonwebtoken'
import pool from '../db.js'

function readToken(req) {
  const header = req.headers.authorization || ''
  return header.startsWith('Bearer ') ? header.slice(7) : null
}

// Vérifie le jeton envoyé par le front dans l'en-tête "Authorization: Bearer <jeton>".
// On relit aussi le compte en base : un compte suspendu après sa connexion est bloqué tout de suite.
export async function requireAuth(req, res, next) {
  const token = readToken(req)
  if (!token) {
    return res.status(401).json({ error: 'Connecte-toi pour accéder à cette page.' })
  }
  let payload
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET)
  } catch {
    return res.status(401).json({ error: 'Session expirée. Reconnecte-toi.' })
  }
  const { rows } = await pool.query('SELECT id, role, status FROM users WHERE id = $1', [payload.id])
  const user = rows[0]
  if (!user) return res.status(401).json({ error: 'Compte introuvable. Reconnecte-toi.' })
  if (user.status !== 'actif') {
    return res.status(403).json({ error: "Ton compte n'est pas actif. Contacte l'équipe Glean." })
  }
  // req.user = { id, role } : utilisable dans les routes suivantes
  req.user = { id: user.id, role: user.role }
  next()
}

// Comme requireAuth, mais laisse passer les visiteurs (req.user reste vide)
export async function optionalAuth(req, res, next) {
  const token = readToken(req)
  if (!token) return next()
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET)
    req.user = { id: payload.id, role: payload.role }
  } catch { /* jeton invalide : on continue en visiteur */ }
  next()
}

// À placer après requireAuth : n'autorise que les rôles donnés
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      return res.status(403).json({ error: "Tu n'as pas accès à cette partie de Glean." })
    }
    next()
  }
}

export const requireAdmin = requireRole('admin')
