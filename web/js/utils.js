/* ===== Outils ===== */
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]
const app = $('#app')

// SÉCURITÉ (anti-XSS) : tout texte venant de la base ou d'un utilisateur passe par esc()
// avant d'être mis dans du HTML. Sinon un titre d'offre comme <img src=x onerror=alert(1)>
// exécuterait du code dans le navigateur des autres visiteurs.
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

const img = (src, alt = '') => `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" onerror="this.style.opacity=0">`
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('fr-FR') : '—')
const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—')
const nf = (n) => Number(n ?? 0).toLocaleString('fr-FR')
const pctOf = (a, b) => (b ? Math.round((a / b) * 100) : 0)

// Lit un formulaire : { nomDuChamp: valeur }
const formData = (form) => Object.fromEntries(new FormData(form).entries())

// Petit message temporaire en bas de l'écran
function toast(text, ok = true) {
  const t = document.createElement('div')
  t.className = `toast ${ok ? 'ok' : 'ko'}`
  t.setAttribute('role', 'status')
  t.textContent = text
  document.body.append(t)
  setTimeout(() => t.remove(), 3500)
}
