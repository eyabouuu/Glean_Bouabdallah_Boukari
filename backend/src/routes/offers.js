// Offres visibles par tout le monde (visiteurs et bénéficiaires)
import { Router } from 'express'
import pool from '../db.js'
import { optionalAuth } from '../middleware/auth.js'
import { OFFER_SELECT, CATEGORIES, toOffer, userPosition } from '../services/offers.js'
import { baseUrl } from '../lib/format.js'

const router = Router()

// Position utilisée pour la distance : ?lat=&lng= dans l'URL, sinon celle du compte connecté
async function viewerPosition(req) {
  const lat = Number(req.query.lat)
  const lng = Number(req.query.lng)
  if (req.query.lat && req.query.lng && !isNaN(lat) && !isNaN(lng)) return [lat, lng]
  return userPosition(req.user?.id)
}

// GET /api/offers/categories
router.get('/categories', (req, res) => {
  res.json(['Tous', ...CATEGORIES])
})

// GET /api/offers?category=Pizzeria&q=pain&lat=..&lng=..
// Offres encore réservables, les plus proches d'abord
router.get('/', optionalAuth, async (req, res) => {
  const [lat, lng] = await viewerPosition(req)
  const params = [lat, lng]
  const where = [`o.status = 'ouverte'`, 'o.pickup_end > NOW()']
  if (req.query.category && req.query.category !== 'Tous') {
    params.push(req.query.category)
    where.push(`o.category = $${params.length}`)
  }
  if (req.query.q) {
    params.push(`%${req.query.q}%`)
    where.push(`(o.title ILIKE $${params.length} OR o.description ILIKE $${params.length} OR r.name ILIKE $${params.length})`)
  }
  const { rows } = await pool.query(
    `${OFFER_SELECT} WHERE ${where.join(' AND ')}
      ORDER BY distance NULLS LAST, o.pickup_start`,
    params
  )
  const base = baseUrl(req)
  res.json(rows.map((row) => toOffer(row, base)))
})

// GET /api/offers/:id : détail d'une offre (même terminée)
router.get('/:id', optionalAuth, async (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Identifiant invalide.' })
  const [lat, lng] = await viewerPosition(req)
  const { rows } = await pool.query(`${OFFER_SELECT} WHERE o.id = $3`, [lat, lng, id])
  if (!rows[0]) return res.status(404).json({ error: 'Offre introuvable.' })
  res.json(toOffer(rows[0], baseUrl(req)))
})

export default router
