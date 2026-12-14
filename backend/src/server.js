import app from './app.js'
import { startScheduler } from './services/smsFlow.js'
import { warmUpModel } from './services/photoAi.js'
import { loadFaq } from './services/chat/faq.js'
import { loadChatModel } from './services/chat/model.js'
import { loadWhisper } from './services/chat/speech.js'

const PORT = process.env.PORT || 3000      // port lu depuis le .env (3000 par défaut)

app.listen(PORT, () => {
  console.log(`API Glean démarrée sur http://localhost:${PORT}`)
  console.log(`SMS : mode ${process.env.SMS_PROVIDER || 'simulation'}`)
})

// Chaque minute : propositions SMS expirées (passage au suivant), offres terminées
startScheduler(60_000)

// Charge le modèle d'IA photo en arrière-plan (sans bloquer le démarrage)
warmUpModel()

// Charge l'assistant (encodeur e5 + vecteurs de la FAQ) en arrière-plan
const t0 = Date.now()
loadFaq()
  .then(() => console.log(`Assistant prêt en ${((Date.now() - t0) / 1000).toFixed(0)} s : ${loadChatModel() ? 'modèle entraîné chargé' : 'modèle NON entraîné (npm run chat:train)'}`))
  .catch((err) => console.error('Assistant indisponible :', err.message))
  // puis Whisper (messages vocaux), plus lourd : chargé après
  .then(() => loadWhisper())
  .then(() => console.log(`Messages vocaux prêts en ${((Date.now() - t0) / 1000).toFixed(0)} s (Whisper)`))
  .catch((err) => console.error('Messages vocaux indisponibles :', err.message))
