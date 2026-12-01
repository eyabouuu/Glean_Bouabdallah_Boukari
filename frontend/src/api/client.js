// Client de l'API Glean : toutes les pages passent par ici pour parler au backend.

// Adresse du backend, lue depuis frontend/.env (VITE_API_URL), 3000 par défaut
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'

const SESSION_KEY = 'glean-session'

// ---------- Session (jeton + utilisateur) gardée dans le navigateur ----------

export function readSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY)) } catch { return null }
}

export function saveSession(session) {
  try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)) } catch { /* stockage indisponible */ }
}

export function clearSession() {
  try { localStorage.removeItem(SESSION_KEY) } catch { /* stockage indisponible */ }
  // Prévient AuthProvider (ex. jeton expiré pendant la navigation)
  window.dispatchEvent(new Event('glean:logout'))
}

// ---------- Requêtes ----------

// Envoie une requête au backend.
// - body : un objet (envoyé en JSON) ou un FormData (envoyé tel quel, pour les fichiers)
// - le jeton de connexion est ajouté automatiquement s'il existe
async function request(path, { method = 'GET', body } = {}) {
  const headers = {}
  const token = readSession()?.token
  if (token) headers.Authorization = `Bearer ${token}`

  let payload = body
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }

  let response
  try {
    response = await fetch(`${API_URL}${path}`, { method, headers, body: payload })
  } catch {
    throw new Error('Impossible de joindre le serveur. Vérifiez que le backend est lancé.')
  }

  if (!response.ok) {
    // Jeton expiré ou compte suspendu : on déconnecte proprement
    if (token && (response.status === 401 || (response.status === 403 && path === '/api/me'))) clearSession()
    const data = await response.json().catch(() => ({}))
    const error = new Error(data.error || `Erreur ${response.status}`)
    error.status = response.status
    error.code = data.code
    throw error
  }
  return response
}

export const apiGet = async (path) => (await request(path)).json()
export const apiPost = async (path, body) => (await request(path, { method: 'POST', body })).json()
export const apiPatch = async (path, body) => (await request(path, { method: 'PATCH', body })).json()
export const apiDelete = async (path) => (await request(path, { method: 'DELETE' })).json()

// Pour les fichiers protégés (justificatifs) : renvoie une URL locale utilisable dans <img> ou un nouvel onglet
export async function apiGetFileUrl(path) {
  const blob = await (await request(path)).blob()
  return URL.createObjectURL(blob)
}
