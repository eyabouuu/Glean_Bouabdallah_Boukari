// Test de bout en bout du backend Glean, sur la vraie base locale.
// Lancer : npm run test:smoke
// Crée des comptes de test (@glean-test.local, positionnés en mer à 0,0 pour ne
// jamais toucher les vrais utilisateurs), joue tout le parcours, puis supprime tout.
import { unlink, readFile } from 'node:fs/promises'
import path from 'node:path'
import bcrypt from 'bcryptjs'
import app from '../src/app.js'
import pool from '../src/db.js'
import sharp from 'sharp'
import { UPLOAD_DIR, OFFER_PHOTO_DIR } from '../src/upload.js'
import { runScheduledTasks, handleIncomingSms } from '../src/services/smsFlow.js'
import { sendSms } from '../src/services/sms.js'
import { smoothForecast, forecastFromSeries, fitRidge, evaluateMl } from '../src/services/forecast.js'
import http from 'node:http'
import crypto from 'node:crypto'

// SÉCURITÉ : le test ne doit JAMAIS envoyer de vrais SMS, même si le .env dit "android" ou "twilio"
// (les numéros de test pourraient appartenir à de vraies personnes)
process.env.SMS_PROVIDER = 'simulation'
process.env.SMS_WEBHOOK_SECRET ||= 'test-secret'
const DOMAIN = '@glean-test.local'
const PHONES = ['+21699000001', '+21699000002']
// Bénéficiaires SMS de la section 14, du plus proche au plus loin du restaurant
const NEAR = ['+21699000011', '+21699000012', '+21699000013', '+21699000014']
const ALL_PHONES = [...PHONES, ...NEAR]
const PASSWORD = 'motdepasse-test-123'

let base
let passed = 0
const check = (cond, label, extra) => {
  if (!cond) throw new Error(`ÉCHEC : ${label}${extra ? ` -> ${JSON.stringify(extra)}` : ''}`)
  passed++
  console.log(`  ✓ ${label}`)
}

async function api(method, url, { token, json, form } = {}) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  let body
  if (json) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(json) }
  if (form) body = form
  const res = await fetch(base + url, { method, headers, body })
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : await res.text()
  return { status: res.status, data }
}

async function cleanup() {
  const { rows } = await pool.query(
    `SELECT b.proof_path FROM beneficiaries b JOIN users u ON u.id = b.user_id WHERE u.email LIKE $1`,
    [`%${DOMAIN}`]
  )
  for (const r of rows) await unlink(path.join(UPLOAD_DIR, r.proof_path)).catch(() => {})
  const { rows: photos } = await pool.query(
    `SELECT o.photo_path FROM offers o JOIN users u ON u.id = o.restaurant_id
      WHERE u.email LIKE $1 AND o.photo_path IS NOT NULL`,
    [`%${DOMAIN}`]
  )
  for (const p of photos) await unlink(path.join(OFFER_PHOTO_DIR, p.photo_path)).catch(() => {})
  await pool.query('DELETE FROM sms_log WHERE phone = ANY($1)', [ALL_PHONES])
  await pool.query('DELETE FROM users WHERE email LIKE $1', [`%${DOMAIN}`])
}

function registerForm(fields, withProof) {
  const form = new FormData()
  for (const [k, v] of Object.entries(fields)) form.append(k, v)
  if (withProof) form.append('proofFile', new Blob(['%PDF-1.4 test'], { type: 'application/pdf' }), 'carte.pdf')
  return form
}

const inMinutes = (m) => new Date(Date.now() + m * 60000).toISOString()

async function main() {
  await cleanup()
  const server = app.listen(0)
  base = `http://localhost:${server.address().port}`

  try {
    console.log('\n1. Inscription, validation admin, connexion')
    const common = { address: 'Test', city: 'Testville', password: PASSWORD, latitude: '0.001', longitude: '0.001' }
    const b1 = await api('POST', '/api/auth/register', { form: registerForm({
      ...common, role: 'beneficiaire', email: `sami${DOMAIN}`, phone: '99 000 001', firstName: 'Sami', lastName: 'Test',
      birthDate: '2003-05-01', cin: '99000001', proofType: 'carte_etudiant', lang: 'fr', smsConsent: 'true',
    }, true) })
    check(b1.status === 201, 'bénéficiaire 1 inscrit', b1.data)
    const b2 = await api('POST', '/api/auth/register', { form: registerForm({
      ...common, role: 'beneficiaire', email: `amel${DOMAIN}`, phone: '+216 99 000 002', firstName: 'Amel', lastName: 'Test',
      birthDate: '2002-02-02', cin: '99000002', proofType: 'cin', lang: 'ar', smsConsent: 'on',
    }, true) })
    check(b2.status === 201, 'bénéficiaire 2 inscrite (arabe)', b2.data)
    const r1 = await api('POST', '/api/auth/register', { form: registerForm({
      ...common, latitude: '0', longitude: '0', role: 'restaurant', email: `resto${DOMAIN}`, phone: '71000000',
      restaurantName: 'Pizzeria Test', managerName: 'Gérant Test', taxId: 'TEST123',
    }) })
    check(r1.status === 201, 'restaurant inscrit', r1.data)

    const early = await api('POST', '/api/auth/login', { json: { email: `sami${DOMAIN}`, password: PASSWORD } })
    check(early.status === 403, 'connexion refusée avant validation')

    // Admin de test créé directement en base (on ne lit jamais le mot de passe du .env)
    await pool.query(
      `INSERT INTO users (role, email, password_hash, status) VALUES ('admin', $1, $2, 'actif')`,
      [`admin${DOMAIN}`, await bcrypt.hash(PASSWORD, 4)]
    )
    const login = async (who) => (await api('POST', '/api/auth/login', { json: { email: `${who}${DOMAIN}`, password: PASSWORD } })).data.token
    const admin = await login('admin')
    for (const id of [b1.data.id, b2.data.id, r1.data.id]) {
      const v = await api('PATCH', `/api/admin/accounts/${id}/status`, { token: admin, json: { status: 'actif' } })
      check(v.status === 200, `compte ${id} validé par l'admin`)
    }
    const sami = await login('sami')
    const amel = await login('amel')
    const resto = await login('resto')
    check(sami && amel && resto, 'les 3 comptes se connectent')

    const wrongRole = await api('GET', '/api/restaurant/stats', { token: sami })
    check(wrongRole.status === 403, 'un bénéficiaire ne peut pas ouvrir l\'espace restaurant')
    const noToken = await api('GET', '/api/me')
    check(noToken.status === 401, 'sans jeton : 401')

    console.log('\n2. Publication d\'une offre + propositions SMS')
    const bad = await api('POST', '/api/restaurant/offers', { token: resto, json: { title: 'x', category: 'Pizzeria' } })
    check(bad.status === 400, 'offre invalide refusée', bad.data)
    const pub = await api('POST', '/api/restaurant/offers', { token: resto, json: {
      title: 'Pizzas margherita', description: 'Cuites ce soir', category: 'Pizzeria', portions: 2,
      pickupStart: inMinutes(-5), pickupEnd: inMinutes(120), allergens: 'gluten, lactose', tags: ['vegetarien'],
    } })
    check(pub.status === 201, 'offre publiée', pub.data)
    check(pub.data.notified === 2, '2 bénéficiaires proches prévenus par SMS', pub.data)
    check(pub.data.offer.allergens.length === 2 && pub.data.offer.total === 2, 'allergènes et stock enregistrés')
    check(pub.data.offer.qty === 0 && pub.data.offer.held === 2, '2 repas mis de côté pour les 2 SMS (0 libre sur le site)', pub.data.offer)
    const offerId = pub.data.offer.id

    const list = await api('GET', '/api/offers?category=Pizzeria&lat=0&lng=0')
    check(list.data.some((o) => o.id === offerId && o.distance === '0,0 km'), 'offre visible dans la liste publique avec distance')

    console.log('\n3. Réservation site + SMS "OUI" + stock')
    const resa1 = await api('POST', '/api/me/reservations', { token: sami, json: { offerId } })
    check(resa1.status === 201 && /^GL-\d{4}$/.test(resa1.data.code), 'Sami réserve sur le site et reçoit un code', resa1.data)
    const again = await api('POST', '/api/me/reservations', { token: sami, json: { offerId } })
    check(again.status === 409, 'double réservation refusée')

    const noKey = await api('POST', '/api/sms/incoming', { json: { from: PHONES[1], body: 'oui' } })
    check(noKey.status === 403, 'webhook SMS refusé sans clé')
    const yes = await api('POST', `/api/sms/incoming?key=${process.env.SMS_WEBHOOK_SECRET}`, { json: { from: '99000002', body: 'Oui' } })
    check(yes.data.action === 'reservee', 'Amel répond OUI par SMS -> réservée', yes.data)

    const detail = await api('GET', `/api/offers/${offerId}`)
    check(detail.data.qty === 0 && detail.data.status === 'ecoulee', 'stock à 0, offre écoulée', detail.data)

    console.log('\n4. Stock partagé : 2 réservations simultanées pour 1 portion')
    const pub2 = await api('POST', '/api/restaurant/offers', { token: resto, json: {
      title: 'Dernière part de tiramisu', category: 'Pâtisserie', portions: 1,
      pickupStart: inMinutes(0), pickupEnd: inMinutes(60),
    } })
    const offer2 = pub2.data.offer.id
    const race = await Promise.all([
      api('POST', '/api/me/reservations', { token: sami, json: { offerId: offer2 } }),
      api('POST', '/api/me/reservations', { token: amel, json: { offerId: offer2 } }),
    ])
    const wins = race.filter((r) => r.status === 201)
    check(wins.length === 1, 'une seule réservation passe', race.map((r) => r.status))
    const loserToken = race[0].status === 201 ? amel : sami
    const winnerToken = race[0].status === 201 ? sami : amel
    const loser = race.find((r) => r.status !== 201)
    check(loser.status === 409, `l'autre reçoit : « ${loser.data.error} »`)

    const limit = await api('POST', '/api/me/reservations', { token: loserToken, json: { offerId: offer2 } })
    check(limit.status === 409, 'toujours refusée ensuite')

    console.log('\n5. Annulation : la portion revient')
    const winnerResa = (await api('GET', '/api/me/reservations', { token: winnerToken })).data.find((r) => r.offerId === offer2)
    const cancel = await api('DELETE', `/api/me/reservations/${winnerResa.id}`, { token: winnerToken })
    check(cancel.status === 200, 'réservation annulée')
    const back = await api('GET', `/api/offers/${offer2}`)
    check(back.data.qty === 1 && back.data.status === 'ouverte', 'stock remonté à 1, offre rouverte', back.data)

    console.log('\n6. Limite de repas par jour (2)')
    const third = await api('POST', '/api/me/reservations', { token: sami, json: { offerId: offer2 } })
    // Sami a 1 repas (offre 1) ; s'il a gagné la course puis annulé, il est à 1 -> 2e passe
    check(third.status === 201, 'Sami réserve son 2e repas du jour')
    const pub3 = await api('POST', '/api/restaurant/offers', { token: resto, json: {
      title: 'Pain du jour', category: 'Boulangerie', portions: 5, pickupStart: inMinutes(0), pickupEnd: inMinutes(60),
    } })
    check(pub3.data.notified === 1, 'Sami (limite atteinte) ne reçoit plus de proposition SMS', pub3.data)
    const fourth = await api('POST', '/api/me/reservations', { token: sami, json: { offerId: pub3.data.offer.id } })
    check(fourth.status === 409 && fourth.data.code === 'limite', 'Sami : 3e repas refusé (limite)', fourth.data)

    console.log('\n7. Retrait chez le restaurant')
    const verify = await api('POST', '/api/restaurant/pickups/verify', { token: resto, json: { code: resa1.data.code.toLowerCase() } })
    check(verify.status === 200 && verify.data.who === 'Sami T.', 'code valide -> repas retiré', verify.data)
    const reuse = await api('POST', '/api/restaurant/pickups/verify', { token: resto, json: { code: resa1.data.code } })
    check(reuse.status === 404, 'le même code ne marche pas deux fois')

    console.log('\n8. 30 min sans réponse : la proposition expire, le repas est libéré')
    const pending = await pool.query(
      `SELECT id FROM reservations WHERE offer_id = $1 AND status = 'en_attente'`, [pub3.data.offer.id]
    )
    check(pending.rowCount === 1, 'Amel a une proposition en attente (1 repas mis de côté pour elle)')
    let o3 = (await api('GET', `/api/offers/${pub3.data.offer.id}`)).data
    check(o3.qty === 4 && o3.held === 1, 'stock : 4 libres + 1 de côté', o3)
    const pid = pending.rows[0].id
    await pool.query(`UPDATE reservations SET expires_at = NOW() - interval '1 minute' WHERE id = $1`, [pid])
    await runScheduledTasks()
    const p = (await pool.query('SELECT status FROM reservations WHERE id = $1', [pid])).rows[0]
    check(p.status === 'expiree', 'pas de réponse -> proposition expirée')
    o3 = (await api('GET', `/api/offers/${pub3.data.offer.id}`)).data
    check(o3.qty === 5 && o3.held === 0, 'personne d\'autre à prévenir -> le repas revient sur le site', o3)

    console.log('\n9. STOP')
    const stop = await api('POST', `/api/sms/incoming?key=${process.env.SMS_WEBHOOK_SECRET}`, { json: { from: PHONES[1], body: 'STOP' } })
    check(stop.data.action === 'stop', 'Amel envoie STOP')
    const amelProfile = await api('GET', '/api/me', { token: amel })
    check(amelProfile.data.consent === false && amelProfile.data.lang === 'ar', 'consentement SMS retiré', amelProfile.data)

    console.log('\n10. Restaurant : tableau de bord, registre, points')
    const stats = await api('GET', '/api/restaurant/stats', { token: resto })
    check(stats.status === 200 && stats.data.mealsGiven === 1 && stats.data.week.length === 7, 'stats restaurant', stats.data)
    const pts = await api('GET', '/api/restaurant/points', { token: resto })
    // 3 publications (15) + offre 1 écoulée (20) + offre 2 écoulée (20) + 1 retrait (10) = 65
    check(pts.data.points === 65, `points : ${pts.data.points} (attendu 65)`, pts.data.pointsLog)
    const reg = await api('GET', '/api/restaurant/registry', { token: resto })
    check(reg.data.length === 2 && reg.data.every((r) => r.phone.includes('•')), 'registre : 2 bénéficiaires, numéros masqués', reg.data)
    const restoResas = await api('GET', '/api/restaurant/reservations', { token: resto })
    check(restoResas.data.length >= 3, 'liste des réservations côté restaurant')

    console.log('\n11. Admin : stats, journal SMS, retrait d\'offre')
    const aStats = await api('GET', '/api/admin/stats', { token: admin })
    check(aStats.status === 200 && aStats.data.sms.sent > 0, 'stats admin', aStats.data)
    const log = await api('GET', '/api/admin/sms?limit=50', { token: admin })
    check(log.data.some((s) => s.dir === 'reçu' && s.text === 'STOP'), 'journal SMS contient le STOP')
    const sim = await api('POST', '/api/admin/sms/simulate', { token: admin, json: { from: PHONES[0], body: 'bonjour' } })
    check(sim.data.action === 'aide', 'simulateur SMS : message inconnu -> aide')
    const withdraw = await api('PATCH', `/api/admin/offers/${offer2}/withdraw`, { token: admin })
    check(withdraw.status === 200 && withdraw.data.notified === 1, 'offre retirée, le réservataire est prévenu', withdraw.data)
    const sus = await api('PATCH', `/api/admin/accounts/${b1.data.id}/status`, { token: admin, json: { status: 'suspendu' } })
    check(sus.status === 200, 'Sami suspendu')
    const blocked = await api('GET', '/api/me', { token: sami })
    check(blocked.status === 403, 'son ancien jeton est bloqué immédiatement')

    console.log('\n12. Traitement de photo par IA')
    // Photo "de téléphone" : grande, avec des métadonnées EXIF
    const phoneJpeg = await sharp({ create: { width: 2400, height: 1800, channels: 3, background: '#2a6fdb' } })
      .jpeg().withExif({ IFD0: { Copyright: 'Téléphone de test', Make: 'TestPhone' } }).toBuffer()
    check(Boolean((await sharp(phoneJpeg).metadata()).exif), 'la photo de départ contient des métadonnées EXIF')
    const photoForm = new FormData()
    for (const [k, v] of Object.entries({ title: 'Test photo', category: 'Autre', portions: '1', pickupStart: inMinutes(0), pickupEnd: inMinutes(60) })) photoForm.append(k, v)
    photoForm.append('photo', new Blob([phoneJpeg], { type: 'image/jpeg' }), 'photo.jpg')
    const withPhoto = await api('POST', '/api/restaurant/offers', { token: resto, form: photoForm })
    check(withPhoto.status === 201 && withPhoto.data.offer.img, 'offre publiée avec photo', withPhoto.data)
    const stored = await sharp(path.join(OFFER_PHOTO_DIR, path.basename(withPhoto.data.offer.img))).metadata()
    check(!stored.exif && Math.max(stored.width, stored.height) <= 1600, `photo nettoyée : EXIF supprimé, ${stored.width}x${stored.height}`)

    const badForm = new FormData()
    badForm.append('photo', new Blob(['pas une image'], { type: 'image/jpeg' }), 'faux.jpg')
    const badPhoto = await api('POST', '/api/restaurant/offers/analyze-photo', { token: resto, form: badForm })
    check(badPhoto.status === 400, 'fichier illisible refusé')

    const blueForm = new FormData()
    blueForm.append('photo', new Blob([phoneJpeg], { type: 'image/jpeg' }), 'bleu.jpg')
    const analysis = await api('POST', '/api/restaurant/offers/analyze-photo', { token: resto, form: blueForm })
    if (analysis.status === 503) {
      console.log('  (modèle CLIP non chargé : pas d\'internet ? analyse IA non testée)')
    } else {
      check(analysis.status === 200 && analysis.data.isFood === false && analysis.data.predictions.length === 5 && analysis.data.predictions[0].food === false,
        `image unie bleue -> pas de la nourriture (vu : ${analysis.data.predictions?.[0]?.label})`, analysis.data)
    }

    console.log('\n13. SMS réels par téléphone Android (avec un FAUX téléphone)')
    // Un petit serveur qui imite l'appli "SMS Gateway for Android" et note ce qu'il reçoit
    const received = []
    const fakePhone = http.createServer((req, res) => {
      let body = ''
      req.on('data', (c) => { body += c })
      req.on('end', () => {
        received.push({ method: req.method, url: req.url, auth: req.headers.authorization, body: body ? JSON.parse(body) : null })
        res.writeHead(202, { 'Content-Type': 'application/json' }).end(JSON.stringify({ id: 'msg-1', state: 'Pending' }))
      })
    }).listen(0)
    const saved = { ...process.env }
    Object.assign(process.env, {
      SMS_PROVIDER: 'android', SMS_GATEWAY_URL: `http://127.0.0.1:${fakePhone.address().port}`,
      SMS_GATEWAY_USER: 'glean', SMS_GATEWAY_PASSWORD: 'motdepasse-passerelle', SMS_GATEWAY_SIGNING_KEY: 'cle-de-test',
    })
    try {
      const status = await sendSms({ phone: PHONES[1], body: 'Glean : test', kind: 'info' })
      const call = received[0]
      check(status === 'livre' && call?.method === 'POST' && call.url === '/message', 'SMS transmis au téléphone (POST /message)')
      check(call.auth === `Basic ${Buffer.from('glean:motdepasse-passerelle').toString('base64')}`, 'authentification Basic envoyée')
      check(call.body.textMessage?.text === 'Glean : test' && call.body.phoneNumbers?.[0] === PHONES[1], 'texte et numéro au bon format', call.body)

      fakePhone.close()
      const failed = await sendSms({ phone: PHONES[1], body: 'Glean : test 2', kind: 'info' })
      check(failed === 'echec', 'téléphone injoignable -> noté "échec" dans le journal, sans planter')

      // Webhook "SMS reçu" signé comme le fait l'appli : HMAC-SHA256(clé, corps + horodatage)
      const signed = async (payloadObj, { key = 'cle-de-test', ts = Math.floor(Date.now() / 1000) } = {}) => {
        const raw = JSON.stringify(payloadObj)
        const sig = crypto.createHmac('sha256', key).update(raw + ts).digest('hex')
        const res = await fetch(`${base}/api/sms/android`, {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Signature': sig, 'X-Timestamp': String(ts) }, body: raw,
        })
        return { status: res.status, data: await res.json() }
      }
      const event = { id: `evt-${Date.now()}`, event: 'sms:received', payload: { sender: '99 000 002', message: 'bonjour' } }
      check((await signed(event, { key: 'mauvaise-cle' })).status === 401, 'webhook avec une fausse signature refusé')
      check((await signed(event, { ts: Math.floor(Date.now() / 1000) - 3600 })).status === 401, 'webhook trop ancien (rejeu) refusé')
      const okRes = await signed(event)
      check(okRes.status === 200 && okRes.data.action === 'aide', 'SMS reçu signé accepté et traité', okRes.data)
      const dup = await signed(event)
      check(dup.data.duplicate === true, 'même événement renvoyé -> traité une seule fois')
    } finally {
      fakePhone.close()
      for (const k of ['SMS_PROVIDER', 'SMS_GATEWAY_URL', 'SMS_GATEWAY_USER', 'SMS_GATEWAY_PASSWORD', 'SMS_GATEWAY_SIGNING_KEY']) {
        if (saved[k] === undefined) delete process.env[k]
        else process.env[k] = saved[k]
      }
      process.env.SMS_PROVIDER = 'simulation'
    }

    console.log('\n14. Règle SMS : 1 SMS par repas, NON / 30 min -> suivant, course site contre SMS')
    // 4 bénéficiaires SMS à 220 m, 330 m, 440 m, 550 m du restaurant + 2 bénéficiaires "site" sans SMS
    const hash = await bcrypt.hash(PASSWORD, 4)
    const mk = async (name, phone, lat, consent) => {
      const { rows } = await pool.query(
        `INSERT INTO users (role, email, phone, password_hash, address, city, latitude, longitude, status)
         VALUES ('beneficiaire', $1, $2, $3, 'Test', 'Testville', $4, 0, 'actif') RETURNING id`,
        [`${name}${DOMAIN}`, phone, hash, lat])
      await pool.query(
        `INSERT INTO beneficiaries (user_id, first_name, last_name, birth_date, cin, proof_type, proof_path, proof_name, proof_mime, sms_consent)
         VALUES ($1, $2, 'Test', '2000-01-01', $3, 'cin', 'aucun-fichier.pdf', 'x.pdf', 'application/pdf', $4)`,
        [rows[0].id, name, String(99100000 + rows[0].id).slice(-8), consent])
      return rows[0].id
    }
    const near = []
    for (let i = 0; i < 4; i++) near.push(await mk(`sms${i + 1}`, NEAR[i], 0.002 + i * 0.001, true))
    await mk('web1', null, 0.01, false)
    await mk('web2', null, 0.01, false)
    const web1 = await login('web1')
    const web2 = await login('web2')
    const smsFrom = (i, text) => handleIncomingSms(NEAR[i], text)
    const statusOf = async (offerId, userId) => (await pool.query(
      'SELECT status FROM reservations WHERE offer_id = $1 AND beneficiary_id = $2 ORDER BY id DESC LIMIT 1', [offerId, userId])).rows[0]?.status
    const publish = async (title, portions) => (await api('POST', '/api/restaurant/offers', { token: resto, json: {
      title, category: 'Plats chauds', portions, pickupStart: inMinutes(0), pickupEnd: inMinutes(120) } })).data

    // A. VOTRE SCÉNARIO : 2 plats, 2 SMS ; 2 clients du site commandent pendant l'attente ; puis les 2 OUI
    const A = await publish('Couscous (scénario course)', 2)
    check(A.notified === 2 && A.offer.qty === 0 && A.offer.held === 2, '2 plats -> 2 SMS aux 2 plus proches, 2 plats mis de côté', A)
    check(await statusOf(A.offer.id, near[0]) === 'en_attente' && await statusOf(A.offer.id, near[1]) === 'en_attente', 'les 2 plus proches (220 m, 330 m) sont sollicités')
    const online = await Promise.all([web1, web2].map((t) => api('POST', '/api/me/reservations', { token: t, json: { offerId: A.offer.id } })))
    check(online.every((r) => r.status === 409 && r.data.code === 'en_cours'), `les 2 commandes du site sont refusées : « ${online[0].data.error} »`, online.map((r) => r.data))
    const yesBoth = await Promise.all([smsFrom(0, 'OUI'), smsFrom(1, 'oui')])
    check(yesBoth.every((r) => r.action === 'reservee' && /^GL-\d{4}$/.test(r.code)), 'les 2 OUI arrivés en même temps sont servis (code reçu)', yesBoth)
    const offA = (await api('GET', `/api/offers/${A.offer.id}`)).data
    check(offA.qty === 0 && offA.held === 0 && offA.status === 'ecoulee', 'offre écoulée, aucun plat vendu deux fois', offA)

    // B. NON -> suivant ; 30 min -> suivant ; plus personne -> le plat revient sur le site
    const B = await publish('Lablabi (cascade)', 1)
    check(B.notified === 1 && await statusOf(B.offer.id, near[0]) === 'en_attente', '1 plat -> 1 seul SMS, au plus proche')
    const no = await smsFrom(0, 'Non')
    check(no.action === 'refus' && await statusOf(B.offer.id, near[0]) === 'annulee', 'il répond NON')
    check(await statusOf(B.offer.id, near[1]) === 'en_attente', '-> le plat est proposé au suivant (330 m)')
    const smsToNext = await pool.query(`SELECT 1 FROM sms_log WHERE phone = $1 AND offer_id = $2 AND kind = 'proposition'`, [NEAR[1], B.offer.id])
    check(smsToNext.rowCount === 1, 'le suivant a bien reçu son SMS')
    const late = async () => {
      await pool.query(`UPDATE reservations SET expires_at = NOW() - interval '1 minute' WHERE offer_id = $1 AND status = 'en_attente'`, [B.offer.id])
      return runScheduledTasks()
    }
    await late()
    check(await statusOf(B.offer.id, near[1]) === 'expiree' && await statusOf(B.offer.id, near[2]) === 'en_attente', '30 min sans réponse -> expiré, proposé au suivant (440 m)')
    const tooLate = await smsFrom(1, 'OUI')
    check(tooLate.action === 'aucune', 'son OUI arrivé trop tard ne prend rien', tooLate)
    // web1 essaie pendant la cascade : le plat est de côté pour quelqu'un d'autre
    const during = await api('POST', '/api/me/reservations', { token: web1, json: { offerId: B.offer.id } })
    check(during.status === 409 && during.data.code === 'en_cours', 'pendant la cascade, le site ne peut pas le prendre')
    await late()
    check(await statusOf(B.offer.id, near[3]) === 'en_attente', 'encore 30 min -> proposé au dernier (550 m)')
    await late()
    const offB = (await api('GET', `/api/offers/${B.offer.id}`)).data
    check(offB.qty === 1 && offB.held === 0, 'plus personne à prévenir -> le plat est libre sur le site', offB)
    const webB = await api('POST', '/api/me/reservations', { token: web1, json: { offerId: B.offer.id } })
    check(webB.status === 201, 'un client du site le réserve')

    // C. Il annule la proposition depuis le site -> suivant ; puis l'offre est retirée
    const C = await publish('Brik (annulation)', 1)
    check(await statusOf(C.offer.id, near[0]) === 'en_attente', 'nouvelle offre : le plus proche est de nouveau sollicité (1 repas aujourd’hui, limite 2)')
    const s1 = await login('sms1')
    const myC = (await api('GET', '/api/me/reservations', { token: s1 })).data.find((r) => r.offerId === C.offer.id)
    const cancelC = await api('DELETE', `/api/me/reservations/${myC.id}`, { token: s1 })
    check(cancelC.status === 200 && cancelC.data.released === 'hold', 'il annule depuis le site')
    check(await statusOf(C.offer.id, near[1]) === 'en_attente', '-> le plat est proposé au suivant')
    const wC = await api('PATCH', `/api/admin/offers/${C.offer.id}/withdraw`, { token: admin })
    check(wC.status === 200 && wC.data.notified === 1, 'offre retirée : la personne qui avait le SMS est prévenue', wC.data)
    const offC = (await pool.query('SELECT portions_held FROM offers WHERE id = $1', [C.offer.id])).rows[0]
    check(offC.portions_held === 0 && await statusOf(C.offer.id, near[1]) === 'annulee', 'plus rien de mis de côté')

    // Cohérence : pour chaque offre, "mis de côté" = nombre de propositions en attente
    const { rows: incoherent } = await pool.query(
      `SELECT o.id, o.portions_held, (SELECT COUNT(*)::int FROM reservations r WHERE r.offer_id = o.id AND r.status = 'en_attente') AS pending
         FROM offers o JOIN users u ON u.id = o.restaurant_id
        WHERE u.email LIKE $1 AND o.status = 'ouverte'
          AND o.portions_held <> (SELECT COUNT(*) FROM reservations r WHERE r.offer_id = o.id AND r.status = 'en_attente')`,
      [`%${DOMAIN}`])
    check(incoherent.length === 0, 'stock cohérent : repas mis de côté = propositions en attente', incoherent)

    console.log('\n15. Assistant des bénéficiaires (chatbot)')
    // Offre insérée directement (sans SMS) : couscous AVEC gluten, à 1,1 km de web2
    const { rows: chatOffer } = await pool.query(
      `INSERT INTO offers (restaurant_id, title, category, allergens, tags, portions_total, portions_left, pickup_start, pickup_end)
       VALUES ($1, 'Couscous du chatbot', 'Plats chauds', '{gluten}', '{plat}', 2, 2, NOW(), NOW() + interval '2 hours') RETURNING id`,
      [r1.data.id])
    const chatOfferId = chatOffer[0].id
    const say = async (message, token = web2) => (await api('POST', '/api/me/chat', { token, json: { message } })).data
    check((await api('POST', '/api/me/chat', { token: resto, json: { message: 'bonjour' } })).status === 403, 'réservé aux bénéficiaires')
    const hello = await say('aslema')
    check(hello.intent === 'salutation' && hello.buttons?.length === 4, `« aslema » -> salutation + menu (${hello.confidence})`, hello)
    const cous = await say('fama couscous ?')
    check(cous.intent === 'trouver_repas' && cous.offers?.some((o) => o.id === chatOfferId), '« fama couscous ? » -> le couscous proche est proposé', cous)
    const noGluten = await say('un repas sans gluten')
    check(!noGluten.offers?.some((o) => o.allergens.includes('gluten')), '« sans gluten » -> aucun repas avec gluten, même en suggestion', noGluten)
    const booked = await api('POST', '/api/me/reservations', { token: web2, json: { offerId: chatOfferId } })
    const code = await say('codi chnoua ?')
    check(code.intent === 'mon_code' && code.text.includes(booked.data.code), `« codi chnoua ? » -> redonne le code ${booked.data.code}`, code)
    const askC = await say('ma najamch nji, nheb nannuli')
    check(askC.intent === 'annuler' && askC.buttons?.length === 2, 'annuler -> demande une confirmation', askC)
    const yesC = await say('oui')
    const cancelled = await pool.query('SELECT status FROM reservations WHERE id = $1', [booked.data.id])
    check(yesC.text.includes('annulé') && cancelled.rows[0].status === 'annulee', '« oui » -> réservation annulée', yesC)
    const faqA = await say("c'est gratuit ?")
    check(faqA.handledAs === 'faq' && faqA.text.includes('gratuit'), 'question -> réponse de la FAQ', faqA)
    const arA = await say('كيفاش نستلم الوجبة؟')
    check(/[؀-ۿ]/.test(arA.text), 'question en arabe -> réponse en arabe', arA)
    check((await api('POST', '/api/me/chat', { token: web2, json: { message: 'x'.repeat(301) } })).status === 400, 'message trop long refusé')
    const chatAdmin = await api('GET', '/api/admin/chat', { token: admin })
    const myLog = chatAdmin.data.logs.find((l) => l.message === 'fama couscous ?')
    check(chatAdmin.data.metrics && myLog?.intent === 'trouver_repas', 'admin : métriques + messages notés dans chat_log', chatAdmin.data.stats)
    const fix = await api('PATCH', `/api/admin/chat/logs/${myLog.id}`, { token: admin, json: { intent: 'trouver_repas' } })
    check(fix.status === 200, "admin : correction d'un message (apprentissage actif)")
    let limited = false
    for (let i = 0; i < 20 && !limited; i++) limited = (await api('POST', '/api/me/chat', { token: web2, json: { message: 'merci' } })).status === 429
    check(limited, 'plus de 20 messages par minute -> 429')

    console.log('\n16. Messages vocaux (Whisper)')
    const sms4 = await login('sms4')
    const voice = async (body, lang = 'fr', token = sms4) => {
      const r = await fetch(`${base}/api/me/chat/voice?lang=${lang}`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'audio/wav' }, body })
      return { status: r.status, data: await r.json() }
    }
    // "Bonjour, quel est mon code de retrait ?" (voix de synthèse Windows, ml/chat/audio/test-fr.wav)
    const wav = await readFile(path.join(import.meta.dirname, '..', 'ml', 'chat', 'audio', 'test-fr.wav'))
    const t0 = Date.now()
    const spoken = await voice(wav)
    check(spoken.status === 200 && /code/i.test(spoken.data.transcript) && spoken.data.intent === 'mon_code',
      `voix -> texte « ${spoken.data.transcript} » -> mon_code (${((Date.now() - t0) / 1000).toFixed(1)} s)`, spoken.data)
    const vlog = await pool.query(`SELECT source FROM chat_log WHERE user_id = (SELECT id FROM users WHERE email = $1) ORDER BY id DESC LIMIT 1`, [`sms4${DOMAIN}`])
    check(vlog.rows[0]?.source === 'voix', 'noté dans chat_log comme message vocal')
    check((await voice(Buffer.from('pas un fichier audio'))).status === 400, 'fichier qui n\'est pas un WAV refusé')
    // 1 s de silence : un WAV 16 kHz mono 16 bits fabriqué à la main (en-tête de 44 octets + zéros)
    const silence = Buffer.alloc(44 + 32000)
    silence.write('RIFF', 0); silence.writeUInt32LE(36 + 32000, 4); silence.write('WAVEfmt ', 8)
    silence.writeUInt32LE(16, 16); silence.writeUInt16LE(1, 20); silence.writeUInt16LE(1, 22)
    silence.writeUInt32LE(16000, 24); silence.writeUInt32LE(32000, 28); silence.writeUInt16LE(2, 32); silence.writeUInt16LE(16, 34)
    silence.write('data', 36); silence.writeUInt32LE(32000, 40)
    const quiet = await voice(silence)
    check(quiet.status === 400 && /entends rien/.test(quiet.data.error), 'silence -> « je n\'entends rien »', quiet.data)
    check((await fetch(`${base}/api/me/chat/voice`, { method: 'POST', headers: { Authorization: `Bearer ${resto}`, 'Content-Type': 'audio/wav' }, body: wav })).status === 403, 'réservé aux bénéficiaires')

    console.log('\n17. Prévision du surplus')
    // a) Les calculs, sur des séries fabriquées ici (rien n'est écrit en base)
    // 4 semaines : 10 portions le vendredi (5), 2 les autres jours ; la série commence un lundi
    const dows = Array.from({ length: 28 }, (_, i) => (i % 7) + 1)
    const pattern = dows.map((d) => (d === 5 ? 10 : 2))
    const friday = smoothForecast(pattern, dows, 5)
    const tuesday = smoothForecast(pattern, dows, 2)
    check(friday > 7 && tuesday < 3, `lissage : vendredi ${friday.toFixed(1)}, mardi ${tuesday.toFixed(1)} (effet du jour appris)`)
    const short = forecastFromSeries({ values: [3, 0, 2], dows: [1, 2, 3], dates: [], lastDow: 3 })
    check(short.ready === false && short.daysAvailable === 3, 'moins de 14 jours -> pas de prévision (pas de faux chiffre)', short)
    // 8 semaines avec du "bruit" (des jours plus ou moins chargés), toujours le même pour un test reproductible
    const noisyDows = Array.from({ length: 56 }, (_, i) => (i % 7) + 1)
    const noisy = noisyDows.map((d, i) => Math.max(0, (d === 5 ? 10 : 2) + [3, -2, 1, -3, 2][i % 5]))
    const full = forecastFromSeries({ values: noisy, dows: noisyDows, dates: [], lastDow: 3 })   // hier = mercredi -> demain = vendredi
    check(full.ready && full.tomorrow === 'vendredi' && full.low <= full.value && full.value <= full.high && full.mae <= full.naiveMae,
      `8 semaines -> ${full.value} portions vendredi (${full.low}–${full.high}), erreur ${full.mae} contre ${full.naiveMae} (naïve)`, full)
    // La régression ridge retrouve une relation connue : y = 1 + 2·x
    const w = fitRidge([[1, 0], [1, 1], [1, 2], [1, 3], [1, 4]], [1, 3, 5, 7, 9], 0)
    check(Math.abs(w[0] - 1) < 1e-6 && Math.abs(w[1] - 2) < 1e-6, 'régression ridge : y = 1 + 2x retrouvé')
    check(evaluateMl([{ values: pattern, dows, dates: dows.map((_, i) => String(i).padStart(3, '0')) }]).active === false,
      'ML désactivé quand il y a trop peu de données')
    // b) Les routes
    const fcResto = (await api('GET', '/api/restaurant/stats', { token: resto })).data.forecast
    check(fcResto && fcResto.ready === false && fcResto.daysNeeded === 14 && fcResto.topDish, 'tableau de bord restaurant : prévision + plat le plus en trop', fcResto)
    const fcAdmin = await api('GET', '/api/admin/forecast', { token: admin })
    check(fcAdmin.status === 200 && Array.isArray(fcAdmin.data.restaurants) && fcAdmin.data.ml && !('weights' in fcAdmin.data.ml), 'admin : vue d\'ensemble de la prévision')
    check((await api('GET', '/api/admin/forecast', { token: resto })).status === 403, 'prévision admin interdite aux restaurants')

    console.log(`\n✅ ${passed} vérifications réussies`)
  } finally {
    server.close()
    await cleanup()
    await pool.end()
  }
}

main().catch((err) => {
  console.error(`\n❌ ${err.message}`)
  process.exitCode = 1
})
