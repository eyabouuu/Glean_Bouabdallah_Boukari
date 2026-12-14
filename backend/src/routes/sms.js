// Réception des SMS envoyés PAR les bénéficiaires ("OUI", "STOP"…)
//
//  POST /api/sms/android  : webhook de l'appli "SMS Gateway for Android" (événement sms:received)
//                           -> vérifié par signature HMAC-SHA256 (SMS_GATEWAY_SIGNING_KEY)
//  POST /api/sms/incoming : webhook Twilio (protégé par SMS_WEBHOOK_SECRET)
// En local sans téléphone, l'admin peut simuler une réponse avec POST /api/admin/sms/simulate.
import { Router } from 'express'
import crypto from 'node:crypto'
import { handleIncomingSms } from '../services/smsFlow.js'

const router = Router()

// ---------------------------------------------------------------------------
// Téléphone Android
// ---------------------------------------------------------------------------

// Identifiants des événements déjà traités : l'appli renvoie le même événement si notre
// réponse tarde (même "id"). Sans ça, un "OUI" pourrait être traité deux fois.
const seenEvents = new Set()
const remember = (id) => {
  seenEvents.add(id)
  if (seenEvents.size > 1000) seenEvents.delete(seenEvents.values().next().value)
}

// Vérifie que la requête vient bien de NOTRE téléphone :
// X-Signature = HMAC-SHA256(clé, corps brut + X-Timestamp), en hexadécimal.
// La clé est affichée dans l'appli : Paramètres -> Webhooks -> Signing Key.
function validSignature(req) {
  const key = process.env.SMS_GATEWAY_SIGNING_KEY
  const signature = req.get('x-signature') || ''
  const timestamp = req.get('x-timestamp') || ''
  if (!key || !req.rawBody || !/^[0-9a-f]+$/i.test(signature)) return false
  // Refuse les requêtes trop anciennes (± 5 min) : empêche de "rejouer" un vieux message capturé
  if (!Number.isFinite(Number(timestamp)) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false
  const expected = crypto.createHmac('sha256', key).update(Buffer.concat([req.rawBody, Buffer.from(timestamp)])).digest()
  const received = Buffer.from(signature, 'hex')
  // Comparaison en temps constant : ne révèle pas, par sa durée, combien de caractères sont justes
  return received.length === expected.length && crypto.timingSafeEqual(received, expected)
}

router.post('/android', async (req, res) => {
  if (!validSignature(req)) return res.status(401).json({ error: 'Signature du webhook invalide.' })

  const { id, event, payload } = req.body || {}
  if (id && seenEvents.has(id)) return res.json({ ok: true, duplicate: true })
  if (id) remember(id)

  // On ne traite que les SMS reçus (les accusés d'envoi/livraison sont simplement acceptés)
  if (event !== 'sms:received') return res.json({ ok: true, ignored: event })
  if (!payload?.sender || payload.message == null) return res.status(400).json({ error: 'Charge utile incomplète.' })

  const result = await handleIncomingSms(payload.sender, payload.message)
  res.json({ ok: true, ...result })
})

// ---------------------------------------------------------------------------
// Twilio
// ---------------------------------------------------------------------------

router.post('/incoming', async (req, res) => {
  // Sans secret configuré, on refuse : sinon n'importe qui pourrait réserver à la place d'un autre
  const secret = process.env.SMS_WEBHOOK_SECRET
  if (!secret || (req.query.key !== secret && req.get('x-webhook-key') !== secret)) {
    return res.status(403).json({ error: 'Webhook SMS non autorisé.' })
  }
  // Twilio envoie From / Body (formulaire) ; on accepte aussi from / body (JSON)
  const from = req.body?.From ?? req.body?.from
  const body = req.body?.Body ?? req.body?.body
  if (!from || body == null) return res.status(400).json({ error: 'Champs from et body requis.' })

  const result = await handleIncomingSms(from, body)
  // Twilio attend du XML ; les réponses sont déjà envoyées par l'API
  if (req.body?.From) return res.type('text/xml').send('<Response></Response>')
  res.json(result)
})

export default router
