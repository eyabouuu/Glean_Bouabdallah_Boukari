/* ===== Client de l'API Glean + session ===== */
// Le site est servi par le même serveur que l'API : les adresses commencent simplement par /api
const SESSION_KEY = 'glean-session'

// Le backend dit "beneficiaire", le front utilise "beneficiary" (comme dans la version React)
const ROLE_FROM_API = { beneficiaire: 'beneficiary', restaurant: 'restaurant', admin: 'admin' }
const HOME_BY_ROLE = { beneficiary: 'espace.html', restaurant: 'restaurant.html', admin: 'admin.html' }

function readSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY)) } catch { return null }
}
let user = readSession()?.user ?? null
// La page d'accueil de l'espace se déduit du rôle (une session ouverte avant le passage aux pages .html
// contient encore une ancienne adresse "#/espace")
if (user) user.home = HOME_BY_ROLE[user.role]

function saveSession(session) {
  try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)) } catch { /* stockage indisponible */ }
  user = session.user
}
function clearSession() {
  try { localStorage.removeItem(SESSION_KEY) } catch { /* stockage indisponible */ }
  user = null
}

// Envoie une requête au backend.
// body : un objet (envoyé en JSON) ou un FormData (envoyé tel quel, pour les fichiers)
// Le jeton de connexion (JWT) est ajouté automatiquement s'il existe.
async function request(path, { method = 'GET', body } = {}) {
  const headers = {}
  const token = readSession()?.token
  if (token) headers.Authorization = `Bearer ${token}`
  let payload = body
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  let res
  try {
    res = await fetch(path, { method, headers, body: payload })
  } catch {
    throw new Error('Impossible de joindre le serveur. Vérifiez que le backend est lancé.')
  }
  if (!res.ok) {
    // Jeton expiré ou compte suspendu : on déconnecte proprement
    if (token && (res.status === 401 || (res.status === 403 && path === '/api/me'))) {
      clearSession()
      if (typeof nav === 'function') nav()
    }
    const data = await res.json().catch(() => ({}))
    const err = new Error(data.error || `Erreur ${res.status}`)
    err.status = res.status
    err.code = data.code
    throw err
  }
  return res
}

const api = {
  get: async (p) => (await request(p)).json(),
  post: async (p, b) => (await request(p, { method: 'POST', body: b })).json(),
  patch: async (p, b) => (await request(p, { method: 'PATCH', body: b })).json(),
  del: async (p) => (await request(p, { method: 'DELETE' })).json(),
  // Fichier protégé (justificatif) -> URL locale utilisable dans un nouvel onglet
  fileUrl: async (p) => URL.createObjectURL(await (await request(p)).blob()),
}

// Vraie connexion : le serveur vérifie le mot de passe (bcrypt) et renvoie un jeton (JWT)
async function signIn(email, password) {
  const { token, user: u } = await api.post('/api/auth/login', { email, password })
  const role = ROLE_FROM_API[u.role]
  saveSession({ token, user: { id: u.id, name: u.name, email: u.email, role, home: HOME_BY_ROLE[role] } })
  return user
}
function signOut() {
  clearSession()
}
