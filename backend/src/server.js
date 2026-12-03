import app from './app.js'
import { startScheduler } from './services/smsFlow.js'
import { warmUpModel } from './services/photoAi.js'

const PORT = process.env.PORT || 3000      // port lu depuis le .env (3000 par défaut)

app.listen(PORT, () => {
  console.log(`API Glean démarrée sur http://localhost:${PORT}`)
  console.log(`SMS : mode ${process.env.SMS_PROVIDER || 'simulation'}`)
})

// Chaque minute : relances SMS (30 min), propositions expirées, offres terminées
startScheduler(60_000)

// Charge le modèle d'IA photo en arrière-plan (sans bloquer le démarrage)
warmUpModel()
