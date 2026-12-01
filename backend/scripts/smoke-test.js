// Test de bout en bout du backend Glean, sur la vraie base locale.
// Lancer : npm run test:smoke
// Crée des comptes de test (@glean-test.local, positionnés en mer à 0,0 pour ne
// jamais toucher les vrais utilisateurs), joue tout le parcours, puis supprime tout.
import { unlink } from 'node:fs/promises'
import path from 'node:path'
import bcrypt from 'bcryptjs'
import app from '../src/app.js'
import pool from '../src/db.js'
import { UPLOAD_DIR } from '../src/upload.js'
import { runScheduledTasks } from '../src/services/smsFlow.js'

process.env.SMS_WEBHOOK_SECRET ||= 'test-secret'
const DOMAIN = '@glean-test.local'
const PHONES = ['+21699000001', '+21699000002']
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
  await pool.query('DELETE FROM sms_log WHERE phone = ANY($1)', [PHONES])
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
    check(pub.data.offer.allergens.length === 2 && pub.data.offer.qty === 2, 'allergènes et stock enregistrés')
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

    console.log('\n8. Relance SMS à 30 min puis expiration')
    const pending = await pool.query(
      `SELECT id FROM reservations WHERE offer_id = $1 AND status = 'en_attente'`, [pub3.data.offer.id]
    )
    check(pending.rowCount === 1, 'Amel a une proposition en attente')
    const pid = pending.rows[0].id
    await pool.query(`UPDATE reservations SET expires_at = NOW() - interval '1 minute' WHERE id = $1`, [pid])
    await runScheduledTasks()
    let p = (await pool.query('SELECT status, reminder_sent_at, expires_at FROM reservations WHERE id = $1', [pid])).rows[0]
    check(p.status === 'en_attente' && p.reminder_sent_at && new Date(p.expires_at) > new Date(), 'relance envoyée, 30 min de plus')
    const relance = await pool.query(`SELECT body FROM sms_log WHERE reservation_id = $1 AND kind = 'relance'`, [pid])
    check(relance.rowCount === 1 && relance.rows[0].body.includes('غلين'), 'relance écrite en arabe pour Amel')
    await pool.query(`UPDATE reservations SET expires_at = NOW() - interval '1 minute' WHERE id = $1`, [pid])
    await runScheduledTasks()
    p = (await pool.query('SELECT status FROM reservations WHERE id = $1', [pid])).rows[0]
    check(p.status === 'expiree', 'pas de réponse après la relance -> expirée')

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
