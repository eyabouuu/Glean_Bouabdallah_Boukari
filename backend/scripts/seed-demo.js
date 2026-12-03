// Données de démonstration (pour la présentation et les tests dans le navigateur).
//   npm run db:seed            -> crée (ou recrée) les comptes et offres de démo
//   npm run db:seed -- --reset -> supprime toutes les données de démo
//
// Tous les comptes de démo ont une adresse @glean-demo.local et le mot de passe DEMO_PASSWORD
// ci-dessous. Ce ne sont PAS de vrais comptes : ne jamais utiliser ce mot de passe ailleurs.
import { writeFile, unlink } from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import pool from '../src/db.js'
import { UPLOAD_DIR } from '../src/upload.js'
import { reserve, verifyPickup } from '../src/services/reservations.js'
import { addPoints } from '../src/services/points.js'
import { holdPortion } from '../src/services/stock.js'
import { handleIncomingSms } from '../src/services/smsFlow.js'
import { msg } from '../src/services/messages.js'

export const DEMO_PASSWORD = 'demo-glean-2026'
const DOMAIN = '@glean-demo.local'

async function reset() {
  const { rows } = await pool.query(
    `SELECT b.proof_path FROM beneficiaries b JOIN users u ON u.id = b.user_id WHERE u.email LIKE $1`,
    [`%${DOMAIN}`]
  )
  for (const r of rows) await unlink(path.join(UPLOAD_DIR, r.proof_path)).catch(() => {})
  await pool.query(`DELETE FROM sms_log WHERE phone LIKE '+21698000%'`)
  const { rowCount } = await pool.query('DELETE FROM users WHERE email LIKE $1', [`%${DOMAIN}`])
  return rowCount
}

async function user({ role, email, phone, lat, lng, address, status = 'actif' }, hash) {
  const { rows } = await pool.query(
    `INSERT INTO users (role, email, phone, password_hash, address, city, latitude, longitude, status, validated_at)
     VALUES ($1, $2, $3, $4, $5, 'Sfax', $6, $7, $8, CASE WHEN $8 = 'actif' THEN NOW() - interval '20 days' END)
     RETURNING id`,
    [role, email + DOMAIN, phone, hash, address, lat, lng, status]
  )
  return rows[0].id
}

async function beneficiary(b, hash) {
  const id = await user({ role: 'beneficiaire', ...b }, hash)
  const file = `${randomUUID()}.pdf`
  await writeFile(path.join(UPLOAD_DIR, file), '%PDF-1.4\n% Justificatif de démonstration Glean\n')
  await pool.query(
    `INSERT INTO beneficiaries (user_id, first_name, last_name, birth_date, cin, proof_type, proof_path, proof_name,
                                proof_mime, lang, sms_consent, consent_at)
     VALUES ($1, $2, $3, '2003-04-12', $4, $5, $6, 'justificatif-demo.pdf', 'application/pdf', $7, $8,
             CASE WHEN $8 THEN NOW() - interval '20 days' END)`,
    [id, b.first, b.last, b.cin, b.proof, file, b.lang, b.consent]
  )
  return id
}

async function restaurant(r, hash) {
  const id = await user({ role: 'restaurant', ...r }, hash)
  await pool.query(
    `INSERT INTO restaurants (user_id, name, manager_name, tax_id, opening_hours) VALUES ($1, $2, $3, $4, $5)`,
    [id, r.name, r.manager, r.tax, r.hours]
  )
  return id
}

// Offre dont le créneau commence dans `startMin` minutes et dure `durMin` minutes
async function offer(restaurantId, o) {
  const { rows } = await pool.query(
    `INSERT INTO offers (restaurant_id, title, description, category, allergens, tags, portions_total, portions_left,
                         pickup_start, pickup_end)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $7, NOW() + make_interval(mins => $8::int), NOW() + make_interval(mins => $9::int))
     RETURNING id`,
    [restaurantId, o.title, o.desc, o.category, o.allergens, o.tags, o.qty, o.startMin, o.startMin + o.durMin]
  )
  await addPoints(pool, restaurantId, 'publication', { offerId: rows[0].id })
  return rows[0].id
}

async function seed() {
  const removed = await reset()
  if (removed) console.log(`Anciennes données de démo supprimées (${removed} comptes).`)
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10)

  await user({ role: 'admin', email: 'admin', phone: null, lat: null, lng: null, address: null }, hash)

  const napoli = await restaurant({ email: 'napoli', name: 'Pizzeria Napoli', manager: 'Karim Ben Salah', tax: '1234567A', hours: '11h00 – 23h00', phone: '+21698000101', address: 'Avenue Habib Bourguiba', lat: 34.7395, lng: 10.7601 }, hash)
  const khobz = await restaurant({ email: 'darelkhobz', name: 'Boulangerie Dar El Khobz', manager: 'Mouna Trabelsi', tax: '7654321B', hours: '06h00 – 20h00', phone: '+21698000102', address: 'Route de Tunis km 1', lat: 34.7468, lng: 10.7577 }, hash)
  const medina = await restaurant({ email: 'elmedina', name: 'Café El Medina', manager: 'Slim Jaziri', tax: '1122334C', hours: '07h00 – 22h00', phone: '+21698000103', address: 'Bab Diwan', lat: 34.7333, lng: 10.7667 }, hash)

  const sami = await beneficiary({ email: 'sami', first: 'Sami', last: 'Ben Ali', cin: '98000001', proof: 'carte_etudiant', lang: 'fr', consent: true, phone: '+21698000001', address: 'Route de Tunis', lat: 34.7450, lng: 10.7590 }, hash)
  const amel = await beneficiary({ email: 'amel', first: 'Amel', last: 'Khemiri', cin: '98000002', proof: 'cin', lang: 'ar', consent: true, phone: '+21698000002', address: 'Sfax El Jadida', lat: 34.7420, lng: 10.7520 }, hash)
  const nizar = await beneficiary({ email: 'nizar', first: 'Nizar', last: 'Trabelsi', cin: '98000003', proof: 'carte_etudiant', lang: 'fr', consent: true, phone: '+21698000003', address: 'Route de Gabès', lat: 34.7300, lng: 10.7550 }, hash)
  // Une inscription en attente, pour montrer l'écran de validation de l'admin
  await beneficiary({ email: 'hana', first: 'Hana', last: 'Cherif', cin: '98000004', proof: 'autre', lang: 'ar', consent: true, phone: '+21698000004', address: 'Cité El Habib', lat: 34.7380, lng: 10.7450, status: 'en_attente' }, hash)

  // Historique : une offre d'hier, entièrement retirée (pour les statistiques)
  const old = await offer(napoli, { title: 'Calzones', desc: 'Calzones jambon-fromage.', category: 'Pizzeria', allergens: ['gluten', 'lactose'], tags: ['pizza'], qty: 2, startMin: -5, durMin: 120 })
  for (const b of [sami, amel]) {
    const { reservation } = await reserve({ beneficiaryId: b, offerId: old, canal: 'site' })
    await verifyPickup({ restaurantId: napoli, code: reservation.pickup_code })
  }
  await pool.query(
    `UPDATE offers SET pickup_start = pickup_start - interval '1 day', pickup_end = pickup_end - interval '1 day', created_at = created_at - interval '1 day' WHERE id = $1`, [old])
  await pool.query(
    `UPDATE reservations SET created_at = created_at - interval '1 day', confirmed_at = confirmed_at - interval '1 day',
            picked_up_at = picked_up_at - interval '1 day' WHERE offer_id = $1`, [old])
  await pool.query(`UPDATE points_log SET created_at = created_at - interval '1 day' WHERE offer_id = $1`, [old])

  // Offres de ce soir
  const pizzas = await offer(napoli, { title: 'Pizzas margherita et 4 fromages', desc: 'Pizzas cuites ce soir, encore chaudes à la fermeture.', category: 'Pizzeria', allergens: ['gluten', 'lactose'], tags: ['vegetarien', 'pizza'], qty: 8, startMin: 0, durMin: 180 })
  await offer(khobz, { title: 'Pain frais et baguettes', desc: 'Baguettes et pains ronds du jour, non vendus.', category: 'Boulangerie', allergens: ['gluten'], tags: ['vegetarien', 'pain'], qty: 12, startMin: 0, durMin: 120 })
  await offer(khobz, { title: 'Croissants et pains au chocolat', desc: 'Viennoiseries du matin, encore moelleuses.', category: 'Pâtisserie', allergens: ['gluten', 'lactose', 'œufs'], tags: ['vegetarien', 'dessert', 'patisserie'], qty: 6, startMin: 30, durMin: 90 })
  await offer(medina, { title: 'Soupe du jour et pain', desc: 'Soupe de légumes maison servie avec du pain.', category: 'Plats chauds', allergens: ['céleri', 'gluten'], tags: ['vegetarien', 'soupe'], qty: 7, startMin: 15, durMin: 120 })

  // Circuit SMS de démo : proposition des pizzas aux 3 bénéficiaires de démo, puis Amel répond OUI.
  // On n'appelle PAS proposeOffer() : il viserait aussi les vrais comptes proches.
  // Et on écrit directement dans le journal : la démo n'envoie jamais de vrai SMS, même avec Twilio.
  const { rows: pizzaRows } = await pool.query(
    `SELECT o.*, r.name AS restaurant FROM offers o JOIN restaurants r ON r.user_id = o.restaurant_id WHERE o.id = $1`, [pizzas])
  for (const [id, phone, lang] of [[sami, '+21698000001', 'fr'], [amel, '+21698000002', 'ar'], [nizar, '+21698000003', 'fr']]) {
    await holdPortion(pool, pizzas)   // 1 pizza mise de côté pour chaque proposition (comme proposeNext)
    const { rows } = await pool.query(
      `INSERT INTO reservations (offer_id, beneficiary_id, canal, status, expires_at)
       VALUES ($1, $2, 'sms', 'en_attente', NOW() + interval '30 minutes') RETURNING id`, [pizzas, id])
    await pool.query(
      `INSERT INTO sms_log (user_id, reservation_id, offer_id, phone, direction, kind, body)
       VALUES ($1, $2, $3, $4, 'envoye', 'proposition', $5)`,
      [id, rows[0].id, pizzas, phone, msg(lang, 'proposition', pizzaRows[0], 30)])
  }
  // Réponse d'Amel : même traitement qu'un vrai SMS reçu (réservation + code), mais sans envoi réel
  process.env.SMS_PROVIDER = 'simulation'
  await handleIncomingSms('+21698000002', 'OUI')

  console.log(`Démo prête. Comptes (mot de passe : voir DEMO_PASSWORD dans scripts/seed-demo.js) :
  admin${DOMAIN}       administrateur
  napoli${DOMAIN}      restaurant (aussi darelkhobz, elmedina)
  sami${DOMAIN}        bénéficiaire (aussi amel, nizar ; hana est en attente de validation)`)
}

try {
  if (process.argv.includes('--reset')) console.log(`Données de démo supprimées (${await reset()} comptes).`)
  else await seed()
} finally {
  await pool.end()
}
