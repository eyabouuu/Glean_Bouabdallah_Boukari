/* ===== Routeur par hash (#/...) ===== */
// [expression de l'adresse, fonction de la page, rôle obligatoire (facultatif)]
const routes = [
  [/^\/$/, home],
  [/^\/offres$/, offersPage],
  [/^\/offres\/(\d+)$/, detail],
  [/^\/connexion$/, login],
  [/^\/inscription$/, register],

  [/^\/espace$/, benOverview, 'beneficiary'],
  [/^\/mes-reservations$/, benReservations, 'beneficiary'],
  [/^\/chatbot$/, benChatbot, 'beneficiary'],
  [/^\/mon-profil$/, benProfile, 'beneficiary'],

  [/^\/restaurant$/, restoDashboard, 'restaurant'],
  [/^\/restaurant\/publier$/, restoPublish, 'restaurant'],
  [/^\/restaurant\/retraits$/, restoPickups, 'restaurant'],
  [/^\/restaurant\/registre$/, restoRegistry, 'restaurant'],
  [/^\/restaurant\/recompenses$/, restoRewards, 'restaurant'],

  [/^\/admin$/, adminDashboard, 'admin'],
  [/^\/admin\/validations$/, adminValidations, 'admin'],
  [/^\/admin\/utilisateurs$/, adminUsers, 'admin'],
  [/^\/admin\/offres$/, adminOffers, 'admin'],
  [/^\/admin\/sms$/, adminSms, 'admin'],
  [/^\/admin\/ia$/, adminAi, 'admin'],
]

// Numéro de la navigation en cours : une page qui attend l'API vérifie qu'on n'a pas
// changé de page entre-temps avant de s'afficher (sinon elle écraserait la nouvelle page)
let ROUTE_ID = 0
const stillHere = () => { const id = ROUTE_ID; return () => id === ROUTE_ID }

async function route() {
  const id = ++ROUTE_ID
  const path = location.hash.slice(1) || '/'
  nav()
  for (const [re, fn, role] of routes) {
    const m = path.match(re)
    if (!m) continue
    // Pages protégées : visiteur -> connexion, mauvais rôle -> son propre espace
    if (role && !user) { location.hash = '#/connexion'; return }
    if (role && user.role !== role) { location.hash = user.home; return }
    scrollTo(0, 0)
    try {
      await fn(m)
    } catch (err) {
      if (id === ROUTE_ID) app.innerHTML = `<main class="wrap">${errorBox(err.message)}<p><a class="sun" href="#/">Retour à l'accueil</a></p></main>`
    }
    return
  }
  app.innerHTML = '<main class="wrap"><p>Page introuvable. <a class="sun" href="#/">Accueil</a></p></main>'
}

addEventListener('hashchange', route)
route()
