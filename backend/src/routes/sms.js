// Réception des SMS (webhook appelé par Twilio quand un bénéficiaire répond)
//
// Dans la console Twilio : "A message comes in" -> POST https://<ton-serveur>/api/sms/incoming?key=<SMS_WEBHOOK_SECRET>
// En local, l'admin peut simuler une réponse avec POST /api/admin/sms/simulate.
import { Router } from 'express'
import { handleIncomingSms } from '../services/smsFlow.js'

const router = Router()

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
