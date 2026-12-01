const u = (id, w = 1200) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`

export const IMG = {
  hero: u('1504674900247-0877df9cc836', 2000),
  bread: u('1509440159596-0249088772ff', 1400),
  pizza: u('1565299624946-b28f40a0ae38', 1400),
  grill: u('1555939594-58d7cb561ad1', 1400),
}

export const categories = ['Tous', 'Boulangerie', 'Pizzeria', 'Plats chauds', 'Salades', 'Pâtisserie']

export const offers = [
  { id: 1, title: 'Pizzas margherita et 4 fromages', restaurant: 'Pizzeria Napoli', category: 'Pizzeria', qty: 5, total: 8, slot: '21h30 – 22h30', distance: '0,6 km', allergens: ['gluten', 'lactose'], tags: ['vegetarien', 'pizza'], img: u('1565299624946-b28f40a0ae38'), desc: 'Pizzas cuites ce soir, encore chaudes à la fermeture.' },
  { id: 2, title: 'Pain frais et baguettes', restaurant: 'Boulangerie Dar El Khobz', category: 'Boulangerie', qty: 12, total: 20, slot: '19h00 – 20h00', distance: '0,3 km', allergens: ['gluten'], tags: ['vegetarien', 'pain'], img: u('1509440159596-0249088772ff'), desc: 'Baguettes et pains ronds du jour, non vendus.' },
  { id: 3, title: 'Brochettes grillées et riz', restaurant: 'Chez Slim', category: 'Plats chauds', qty: 4, total: 6, slot: '22h00 – 23h00', distance: '1,2 km', allergens: [], tags: ['viande', 'plat'], img: u('1555939594-58d7cb561ad1'), desc: 'Brochettes de poulet, riz parfumé et sauce maison.' },
  { id: 4, title: 'Salades composées', restaurant: 'Le Jardin', category: 'Salades', qty: 6, total: 6, slot: '20h30 – 21h30', distance: '0,9 km', allergens: ['fruits à coque'], tags: ['vegetarien', 'salade'], img: u('1546069901-ba9599a7e63c'), desc: 'Salades fraîches préparées ce midi.' },
  { id: 5, title: 'Croissants et pains au chocolat', restaurant: 'Pâtisserie Saïda', category: 'Pâtisserie', qty: 9, total: 15, slot: '18h30 – 19h30', distance: '0,5 km', allergens: ['gluten', 'lactose', 'œufs'], tags: ['vegetarien', 'dessert', 'patisserie'], img: u('1555507036-ab1f4038808a'), desc: 'Viennoiseries du matin, encore moelleuses.' },
  { id: 6, title: 'Pâtes à la sauce tomate', restaurant: 'Trattoria Sfax', category: 'Plats chauds', qty: 3, total: 10, slot: '22h00 – 22h45', distance: '1,8 km', allergens: ['gluten'], tags: ['vegetarien', 'pates', 'plat'], img: u('1621996346565-e3dbc646d9a9'), desc: 'Portions individuelles de pâtes, sauce tomate basilic.' },
  { id: 7, title: 'Soupe du jour et pain', restaurant: 'Café El Medina', category: 'Plats chauds', qty: 7, total: 10, slot: '20h00 – 21h00', distance: '0,7 km', allergens: ['céleri'], tags: ['vegetarien', 'soupe'], img: u('1547592166-23ac45744acd'), desc: 'Soupe de légumes maison servie avec du pain.' },
  { id: 8, title: 'Bowls de légumes et céréales', restaurant: 'Green Bowl', category: 'Salades', qty: 2, total: 5, slot: '21h00 – 22h00', distance: '1,5 km', allergens: ['sésame'], tags: ['vegetarien', 'salade'], img: u('1512621776951-a57141f2eefd'), desc: 'Bowls équilibrés, légumes rôtis et céréales.' },
]

export const reservations = [
  { id: 104, offerId: 7, canal: 'SMS', status: 'en attente', code: '—', date: "Aujourd'hui, 20h05", minutesLeft: 24 },
  { id: 101, offerId: 1, canal: 'Site', status: 'confirmée', code: 'GL-4829', date: "Aujourd'hui, 18h40" },
  { id: 102, offerId: 2, canal: 'SMS', status: 'retirée', code: 'GL-3175', date: 'Hier, 19h10' },
  { id: 103, offerId: 5, canal: 'SMS', status: 'expirée', code: '—', date: 'Il y a 3 jours' },
]

export const beneficiary = {
  name: 'Sami Ben Ali',
  phone: '+216 •• ••• 482',
  zone: 'Sfax, Route de Tunis',
  lang: 'fr',
  validated: true,
  validatedOn: '03/11/2026',
  consentOn: '03/11/2026',
  mealsReceived: 14,
  dailyLimit: 2,
}

// "0,6 km" -> 0.6 (parseFloat seul s'arrête à la virgule)
export const km = (d) => parseFloat(String(d).replace(',', '.'))

export function levelInfo(points) {
  const idx = levels.findLastIndex((l) => points >= l.min)
  const cur = levels[idx]
  const next = levels[idx + 1]
  return { idx, cur, next, pct: next ? ((points - cur.min) / (next.min - cur.min)) * 100 : 100 }
}

export const registry = [
  { id: 1, name: 'Sami Ben Ali', phone: '+216 20 123 482', lang: 'fr', zone: 'Route de Tunis', dist: 0.4, consent: true, status: 'validé' },
  { id: 2, name: 'Amel Khemiri', phone: '+216 22 555 310', lang: 'ar', zone: 'Sfax El Jadida', dist: 0.7, consent: true, status: 'validé' },
  { id: 3, name: 'Nizar Trabelsi', phone: '+216 55 410 276', lang: 'fr', zone: 'Route de Gabès', dist: 1.1, consent: true, status: 'validé' },
  { id: 4, name: 'Rim Hamdi', phone: '+216 98 774 120', lang: 'ar', zone: 'Cité El Habib', dist: 1.4, consent: true, status: 'validé' },
  { id: 5, name: 'Walid Mejri', phone: '+216 29 330 915', lang: 'fr', zone: 'Sakiet Ezzit', dist: 1.9, consent: false, status: 'validé' },
  { id: 6, name: 'Hana Cherif', phone: '+216 50 612 044', lang: 'ar', zone: 'Route de Tunis', dist: 2.3, consent: true, status: 'en attente' },
  { id: 7, name: 'Karim Zouari', phone: '+216 21 908 733', lang: 'fr', zone: 'Sfax Médina', dist: 2.8, consent: true, status: 'validé' },
  { id: 8, name: 'Salma Jlassi', phone: '+216 97 220 581', lang: 'ar', zone: 'Route de Mahdia', dist: 3.5, consent: true, status: 'validé' },
]

export const restaurantReservations = [
  { id: 1, who: 'Sami B.', offer: 'Pizzas margherita et 4 fromages', canal: 'Site', status: 'confirmée', code: 'GL-4829' },
  { id: 2, who: 'Amel K.', offer: 'Pizzas margherita et 4 fromages', canal: 'SMS', status: 'confirmée', code: 'GL-5531' },
  { id: 3, who: 'Nizar T.', offer: 'Pizzas margherita et 4 fromages', canal: 'SMS', status: 'en attente', code: '—' },
  { id: 4, who: 'Rim H.', offer: 'Pizzas pepperoni', canal: 'SMS', status: 'retirée', code: 'GL-3175' },
  { id: 5, who: 'Walid M.', offer: 'Calzones', canal: 'SMS', status: 'expirée', code: '—' },
]

export const pointsLog = [
  { a: 'Offre entièrement écoulée', p: 20, t: 'Hier' },
  { a: 'Repas retiré', p: 10, t: 'Hier' },
  { a: 'Offre publiée', p: 5, t: 'Hier' },
  { a: 'Repas retiré', p: 10, t: 'Il y a 2 jours' },
  { a: 'Offre publiée', p: 5, t: 'Il y a 2 jours' },
]

export const leaderboard = [
  { name: 'Boulangerie Dar El Khobz', meals: 212 },
  { name: 'Pizzeria Napoli', meals: 128 },
  { name: 'Café El Medina', meals: 97 },
  { name: 'Pâtisserie Saïda', meals: 84 },
  { name: 'Le Jardin', meals: 61 },
]

export const restaurantStats = {
  name: 'Pizzeria Napoli',
  mealsGiven: 128,
  sellRate: 86,
  points: 470,
  forecastTomorrow: 7,
  week: [
    { d: 'Lun', v: 5 }, { d: 'Mar', v: 8 }, { d: 'Mer', v: 4 },
    { d: 'Jeu', v: 6 }, { d: 'Ven', v: 11 }, { d: 'Sam', v: 9 }, { d: 'Dim', v: 7 },
  ],
  recent: [
    { id: 1, title: 'Pizzas margherita et 4 fromages', qty: 8, left: 5, status: 'ouverte' },
    { id: 11, title: 'Pizzas pepperoni', qty: 6, left: 0, status: 'écoulée' },
    { id: 12, title: 'Calzones', qty: 4, left: 0, status: 'écoulée' },
  ],
}

export const levels = [
  { name: 'Bronze', min: 0 },
  { name: 'Argent', min: 300 },
  { name: 'Or', min: 600 },
  { name: 'Platine', min: 1000 },
]

// ---------- Administration ----------

export const pendingProofs = [
  { id: 1, name: 'Hana Cherif', type: 'Carte étudiante', zone: 'Route de Tunis', sent: "Aujourd'hui, 09h12" },
  { id: 2, name: 'Mehdi Ayari', type: 'CIN', zone: 'Sakiet Ezzit', sent: 'Hier, 17h40' },
  { id: 3, name: 'Ines Gharbi', type: 'Document attestant de la pauvreté', zone: 'Sfax Médina', sent: 'Hier, 11h05' },
]

export const pendingRestaurants = [
  { id: 1, name: 'Boulangerie El Amal', kind: 'Boulangerie', city: 'Sfax', sent: "Aujourd'hui, 08h30" },
  { id: 2, name: 'Pâtisserie Les Délices', kind: 'Pâtisserie', city: 'Sfax', sent: 'Hier, 14h20' },
]

export const users = [
  { id: 1, name: 'Sami Ben Ali', role: 'bénéficiaire', email: 'sami@mail.tn', status: 'actif' },
  { id: 2, name: 'Amel Khemiri', role: 'bénéficiaire', email: 'amel@mail.tn', status: 'actif' },
  { id: 3, name: 'Pizzeria Napoli', role: 'restaurateur', email: 'napoli@mail.tn', status: 'actif' },
  { id: 4, name: 'Boulangerie Dar El Khobz', role: 'restaurateur', email: 'darelkhobz@mail.tn', status: 'actif' },
  { id: 5, name: 'Café El Medina', role: 'restaurateur', email: 'elmedina@mail.tn', status: 'suspendu' },
  { id: 6, name: 'Rim Hamdi', role: 'bénéficiaire', email: 'rim@mail.tn', status: 'actif' },
  { id: 7, name: 'Équipe Glean', role: 'administrateur', email: 'admin@glean.tn', status: 'actif' },
]

export const smsLog = [
  { id: 1, dir: 'envoyé', who: 'Sami B.', text: 'Glean : 4 pizzas gratuites chez Pizzeria Napoli. Répondez OUI.', status: 'livré', date: "Aujourd'hui 20h05" },
  { id: 2, dir: 'reçu', who: 'Sami B.', text: 'OUI', status: 'livré', date: "Aujourd'hui 20h08" },
  { id: 3, dir: 'envoyé', who: 'Sami B.', text: 'Réservé ! Code de retrait : GL-4829.', status: 'livré', date: "Aujourd'hui 20h08" },
  { id: 4, dir: 'envoyé', who: 'Nizar T.', text: 'Glean : 4 pizzas gratuites chez Pizzeria Napoli. Répondez OUI.', status: 'échec', date: "Aujourd'hui 20h05" },
  { id: 5, dir: 'reçu', who: 'Walid M.', text: 'STOP', status: 'livré', date: 'Hier 19h30' },
  { id: 6, dir: 'envoyé', who: 'Rim H.', text: 'Offre terminée, merci de votre réponse.', status: 'livré', date: 'Hier 19h40' },
]

export const adminStats = {
  meals: 1240, people: 860, kg: 620, restaurants: 42,
  week: [{ d: 'Lun', v: 140 }, { d: 'Mar', v: 188 }, { d: 'Mer', v: 160 }, { d: 'Jeu', v: 205 }, { d: 'Ven', v: 262 }, { d: 'Sam', v: 190 }, { d: 'Dim', v: 95 }],
  sms: { sent: 312, yes: 187, expired: 64, stop: 9 },
}