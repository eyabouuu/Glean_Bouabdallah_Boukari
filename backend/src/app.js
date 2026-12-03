// L'application Express (routes + middlewares). Démarrée par server.js,
// importée telle quelle par le script de test.
import express from 'express'
import cors from 'cors'
import multer from 'multer'
import path from 'node:path'
import pool from './db.js'
import { OFFER_PHOTO_DIR } from './upload.js'
import authRoutes from './routes/auth.js'
import adminRoutes from './routes/admin.js'
import offerRoutes from './routes/offers.js'
import beneficiaryRoutes from './routes/beneficiary.js'
import restaurantRoutes from './routes/restaurant.js'
import smsRoutes from './routes/sms.js'

const app = express()

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }))
// On garde aussi le corps "brut" (octets exacts) : nécessaire pour vérifier la signature
// des webhooks du téléphone Android (calculée sur le corps tel qu'il a été envoyé)
app.use(express.json({ verify: (req, res, buf) => { req.rawBody = buf } }))
// Twilio envoie les SMS reçus en "formulaire" (application/x-www-form-urlencoded)
app.use(express.urlencoded({ extended: false }))

// Photos des offres : publiques. (Les justificatifs, eux, ne sont JAMAIS servis ici.)
app.use('/uploads/offres', express.static(OFFER_PHOTO_DIR))

// Le site (HTML / CSS / JavaScript du dossier web/) : servi par le même serveur que l'API
// -> une seule adresse (http://localhost:3000), pas de problème de CORS
app.use(express.static(path.join(import.meta.dirname, '..', '..', 'web')))

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' })
})

// Chiffres d'impact pour la page d'accueil (publics, sans aucune donnée personnelle)
app.get('/api/stats/public', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT
       (SELECT COUNT(*)::int FROM reservations WHERE status = 'retiree') AS meals,
       (SELECT COUNT(DISTINCT beneficiary_id)::int FROM reservations WHERE status = 'retiree') AS people,
       (SELECT COUNT(*)::int FROM users WHERE role = 'restaurant' AND status = 'actif') AS restaurants`
  )
  const s = rows[0]
  res.json({ meals: s.meals, people: s.people, kg: Math.round(s.meals * 0.5), restaurants: s.restaurants })
})

// Vérifie que le backend arrive à parler à PostgreSQL
app.get('/api/db-test', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW()')
    res.json(result.rows)
  } catch (err) {
    console.error('Erreur base de données :', err.message)
    res.status(500).json({ error: err.message })
  }
})

app.use('/api/auth', authRoutes)              // inscription et connexion
app.use('/api/offers', offerRoutes)           // offres publiques
app.use('/api/me', beneficiaryRoutes)         // espace bénéficiaire
app.use('/api/restaurant', restaurantRoutes)  // espace restaurant
app.use('/api/admin', adminRoutes)            // tableau de bord admin
app.use('/api/sms', smsRoutes)                // SMS reçus (webhook)

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Route introuvable.' })
})

// Gestion des erreurs : Express 5 envoie ici les erreurs des routes async
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const isPhoto = err.field === 'photo'
    const message = err.code === 'LIMIT_FILE_SIZE'
      ? `${isPhoto ? 'La photo' : 'Le justificatif'} dépasse 5 Mo.`
      : isPhoto ? 'La photo doit être un JPG, PNG ou WEBP.' : 'Le justificatif doit être un PDF, JPG ou PNG.'
    return res.status(400).json({ error: message })
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON invalide.' })
  }
  console.error(err)
  res.status(500).json({ error: 'Erreur du serveur. Réessaie dans un instant.' })
})

export default app
