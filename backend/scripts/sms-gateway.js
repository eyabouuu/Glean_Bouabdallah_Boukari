// Outils pour la passerelle SMS Android ("SMS Gateway for Android", mode Local Server)
//
//   npm run sms:check                  -> le téléphone répond-il ? quels webhooks sont enregistrés ?
//   npm run sms:webhook                -> enregistre le webhook "SMS reçu" vers le serveur Glean
//   npm run sms:test -- +216XXXXXXXX   -> envoie UN vrai SMS de test à ce numéro (le tien !)
//
// Lit SMS_GATEWAY_URL, SMS_GATEWAY_USER, SMS_GATEWAY_PASSWORD (et SMS_WEBHOOK_URL) dans le .env
import 'dotenv/config'
import { gatewayRequest } from '../src/services/sms.js'
import { normalizePhone } from '../src/lib/format.js'

// Adresse à laquelle le téléphone envoie les SMS reçus. Par défaut 127.0.0.1 : grâce à
// "adb reverse", le 127.0.0.1 du téléphone mène au serveur Glean du PC (seul http autorisé par l'appli).
const WEBHOOK_URL = process.env.SMS_WEBHOOK_URL || `http://127.0.0.1:${process.env.PORT || 3000}/api/sms/android`
const [command = 'check', arg] = process.argv.slice(2)

async function listWebhooks() {
  const list = await gatewayRequest('GET', '/webhooks')
  return Array.isArray(list) ? list : []
}

try {
  if (command === 'check') {
    const health = await gatewayRequest('GET', '/health')
    console.log(`Passerelle : ${process.env.SMS_GATEWAY_URL}`)
    console.log('Santé :', JSON.stringify(health))
    const hooks = await listWebhooks()
    console.log(`Webhooks enregistrés (${hooks.length}) :`)
    for (const h of hooks) console.log(`  - ${h.event} -> ${h.url}  (id ${h.id})`)
    if (!hooks.some((h) => h.event === 'sms:received')) console.log('Aucun webhook "sms:received" : lancez npm run sms:webhook')
  } else if (command === 'webhook') {
    const hooks = await listWebhooks()
    if (hooks.some((h) => h.event === 'sms:received' && h.url === WEBHOOK_URL)) {
      console.log(`Déjà enregistré : sms:received -> ${WEBHOOK_URL}`)
    } else {
      const created = await gatewayRequest('POST', '/webhooks', { url: WEBHOOK_URL, event: 'sms:received' })
      console.log(`Webhook enregistré : sms:received -> ${WEBHOOK_URL}`, created?.id ? `(id ${created.id})` : '')
    }
  } else if (command === 'test') {
    const phone = normalizePhone(arg)
    if (!phone || phone.length < 12) throw new Error('Indiquez votre numéro : npm run sms:test -- +216XXXXXXXX')
    const result = await gatewayRequest('POST', '/message', {
      textMessage: { text: 'Glean : SMS de test. Si vous lisez ceci, la passerelle fonctionne.' },
      phoneNumbers: [phone],
    })
    console.log(`SMS de test envoyé à ${phone}.`, result ? JSON.stringify(result) : '')
  } else {
    console.log('Commandes : check | webhook | test <numéro>')
  }
  process.exit(0)
} catch (err) {
  console.error(`Erreur : ${err.message}`)
  if (/fetch failed|ECONNREFUSED|timeout|aborted/i.test(err.message)) {
    console.error("Le téléphone ne répond pas : l'appli est-elle démarrée (Start Service) ? L'adresse SMS_GATEWAY_URL est-elle la bonne ? Si vous passez par USB : adb forward tcp:8080 tcp:8080")
  }
  process.exit(1)
}
