// L'application Express (routes + middlewares). Démarrée par server.js,
// importée telle quelle par le script de test.
import express from 'express'
import cors from 'cors'
import multer from 'multer'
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
app.use(express.json())
// Twilio envoie les SMS reçus en "formulaire" (application/x-www-form-urlencoded)
app.use(express.urlencoded({ extended: false }))

// Photos des offres : publiques. (Les justificatifs, eux, ne sont JAMAIS servis ici.)
app.use('/uploads/offres', express.static(OFFER_PHOTO_DIR))

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' })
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
