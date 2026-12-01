// ENVOI DES SMS + JOURNAL
//
// SMS_PROVIDER=simulation (par défaut) : rien n'est envoyé, le SMS est affiché dans la
// console et enregistré dans sms_log. Parfait pour la démo et les tests.
// SMS_PROVIDER=twilio : envoi réel via l'API Twilio (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN,
// TWILIO_FROM dans le .env). Twilio renvoie les réponses sur POST /api/sms/incoming.
import pool from '../db.js'

const provider = () => (process.env.SMS_PROVIDER || 'simulation').toLowerCase()

async function sendWithTwilio(to, body) {
  const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token, TWILIO_FROM: from } = process.env
  if (!sid || !token || !from) throw new Error('Configuration Twilio incomplète dans le .env')
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ To: to, From: from, Body: body }),
  })
  if (!res.ok) throw new Error(`Twilio a répondu ${res.status}`)
}

// Envoie un SMS et l'écrit dans le journal. Ne lance jamais d'erreur :
// un SMS raté est noté "echec" dans le journal, il ne doit pas casser une réservation.
export async function sendSms({ phone, body, kind, userId = null, offerId = null, reservationId = null }) {
  let status = 'livre'
  try {
    if (provider() === 'twilio') await sendWithTwilio(phone, body)
    else console.log(`[SMS simulé -> ${phone}] ${body}`)
  } catch (err) {
    console.error(`Échec d'envoi du SMS à ${phone} :`, err.message)
    status = 'echec'
  }
  try {
    await pool.query(
      `INSERT INTO sms_log (user_id, reservation_id, offer_id, phone, direction, kind, body, status)
       VALUES ($1, $2, $3, $4, 'envoye', $5, $6, $7)`,
      [userId, reservationId, offerId, phone, kind, body, status]
    )
  } catch (err) {
    console.error('Impossible d\'écrire le SMS dans le journal :', err.message)
  }
  return status
}

// Enregistre un SMS reçu
export async function logIncoming({ phone, body, userId = null, reservationId = null, offerId = null }) {
  await pool.query(
    `INSERT INTO sms_log (user_id, reservation_id, offer_id, phone, direction, kind, body, status)
     VALUES ($1, $2, $3, $4, 'recu', 'reponse', $5, 'livre')`,
    [userId, reservationId, offerId, phone, body]
  )
}
