/* ===== Démarrage d'une page ===== */
// Le site a un fichier HTML par page (index.html, offres.html, connexion.html…).
// Chaque fichier HTML contient la structure de sa page, et se termine par une ligne comme :
//   <script>startPage(offersPage)</script>                 page publique
//   <script>startPage(benOverview, 'beneficiary')</script> page réservée à un rôle
// startPage :
//   1. protège les pages privées : visiteur -> connexion.html, mauvais rôle -> son propre espace
//   2. dessine la barre du haut (et le nom dans la barre latérale des espaces)
//   3. lance la fonction de la page, qui remplit les zones de la page avec les données du serveur
async function startPage(fn, role = null) {
  if (role && !user) { location.replace('connexion.html'); return }
  if (role && user.role !== role) { location.replace(user.home); return }
  nav()
  if (role) fillWho()
  try {
    await fn()
  } catch (err) {
    // Erreur (serveur éteint, offre introuvable…) : un message clair au lieu d'une page cassée
    const zone = $('#page') || $('#app')
    zone.innerHTML = `<div class="wrap">${errorBox(err.message)}<p><a class="sun" href="index.html">Retour à l'accueil</a></p></div>`
  }
}

// Anciennes adresses (#/offres, #/mes-reservations…) : on redirige vers le bon fichier HTML,
// pour que les anciens liens et favoris continuent de marcher.
const OLD_ADDRESSES = {
  '/': 'index.html', '/offres': 'offres.html', '/connexion': 'connexion.html', '/inscription': 'inscription.html',
  '/espace': 'espace.html', '/mes-reservations': 'mes-reservations.html', '/chatbot': 'assistant.html', '/mon-profil': 'mon-profil.html',
  '/restaurant': 'restaurant.html', '/restaurant/publier': 'restaurant-publier.html', '/restaurant/retraits': 'restaurant-retraits.html',
  '/restaurant/registre': 'restaurant-registre.html', '/restaurant/recompenses': 'restaurant-recompenses.html',
  '/admin': 'admin.html', '/admin/validations': 'admin-validations.html', '/admin/utilisateurs': 'admin-utilisateurs.html',
  '/admin/offres': 'admin-offres.html', '/admin/sms': 'admin-sms.html', '/admin/ia': 'admin-ia.html',
}
if (location.hash.startsWith('#/')) {
  const old = location.hash.slice(1)
  const offer = old.match(/^\/offres\/(\d+)$/)
  const to = offer ? `offre.html?id=${offer[1]}` : OLD_ADDRESSES[old]
  if (to) location.replace(to)
}
