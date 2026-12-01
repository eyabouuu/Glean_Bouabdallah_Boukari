import app from './app.js'
import { startScheduler } from './services/smsFlow.js'

const PORT = process.env.PORT || 3000      // port lu depuis le .env (3000 par défaut)

app.listen(PORT, () => {
  console.log(`API Glean démarrée sur http://localhost:${PORT}`)
  console.log(`SMS : mode ${process.env.SMS_PROVIDER || 'simulation'}`)
})

// Chaque minute : relances SMS (30 min), propositions expirées, offres terminées
startScheduler(60_000)
