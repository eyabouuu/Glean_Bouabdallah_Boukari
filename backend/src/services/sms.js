// ENVOI DES SMS + JOURNAL
//
// Le fournisseur se choisit dans le .env avec SMS_PROVIDER :
//  - simulation (par défaut) : rien n'est envoyé, le SMS est affiché dans la console et
//    enregistré dans sms_log. Pour la démo et les tests.
//  - android : envoi RÉEL par un téléphone Android avec une puce tunisienne, grâce à l'appli
//    open source "SMS Gateway for Android" (https://sms-gate.app) en mode "Local Server".
//    Variables : SMS_GATEWAY_URL, SMS_GATEWAY_USER, SMS_GATEWAY_PASSWORD.
//    Les réponses ("OUI", "STOP") reviennent sur POST /api/sms/android (webhook signé).
//  - twilio : envoi réel via l'API Twilio (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM).
import pool from '../db.js'

export const provider = () => (process.env.SMS_PROVIDER || 'simulation').toLowerCase()

// ---- Passerelle Android ----

function gatewayConfig() {
  const { SMS_GATEWAY_URL: url, SMS_GATEWAY_USER: user, SMS_GATEWAY_PASSWORD: password } = process.env
  if (!url || !user || !password) {
    throw new Error('Passerelle Android : SMS_GATEWAY_URL, SMS_GATEWAY_USER et SMS_GATEWAY_PASSWORD sont requis dans le .env')
  }
  return {
    url: url.replace(/\/+$/, ''),
    // Le mode "Local Server" n'accepte que l'authentification Basic (identifiants affichés dans l'appli)
    auth: `Basic ${Buffer.from(`${user}:${password}`).toString('base64')}`,
  }
}

// Appel générique à l'API du téléphone (utilisé aussi par scripts/sms-gateway.js)
export async function gatewayRequest(method, route, body) {
  const { url, auth } = gatewayConfig()
  const res = await fetch(`${url}${route}`, {
    method,
    headers: { Authorization: auth, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10_000),          // téléphone injoignable -> échec au bout de 10 s
  })
  const text = await res.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch { data = text }
  if (!res.ok) throw new Error(`Passerelle Android : HTTP ${res.status} ${typeof data === 'string' ? data : JSON.stringify(data)}`)
  return data
}

async function sendWithAndroid(to, body) {
  // Format documenté : { textMessage: { text }, phoneNumbers: [...] }
  return gatewayRequest('POST', '/message', { textMessage: { text: body }, phoneNumbers: [to], withDeliveryReport: true })
}

// ---- Twilio ----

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

// Comptes créés par seed-demo.js et smoke-test.js (emails @glean-demo.local / @glean-test.local)
async function isFakeAccount(userId) {
  const { rows } = await pool.query(
    `SELECT 1 FROM users WHERE id = $1 AND (email LIKE '%@glean-demo.local' OR email LIKE '%@glean-test.local')`,
    [userId]
  )
  return rows.length > 0
}

// Envoie un SMS et l'écrit dans le journal. Ne lance jamais d'erreur :
// un SMS raté est noté "echec" dans le journal, il ne doit pas casser une réservation.
export async function sendSms({ phone, body, kind, userId = null, offerId = null, reservationId = null }) {
  let status = 'livre'
  try {
    let p = provider()
    // Garde-fou : les comptes de démo / de test n'ont pas de vrais numéros -> jamais de vrai SMS
    if (p !== 'simulation' && userId && (await isFakeAccount(userId))) p = 'simulation'
    if (p === 'android') await sendWithAndroid(phone, body)
    else if (p === 'twilio') await sendWithTwilio(phone, body)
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
