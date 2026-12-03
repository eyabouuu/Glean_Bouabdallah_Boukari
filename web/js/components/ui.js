/* ===== Petits composants d'interface (renvoient du HTML sous forme de texte) ===== */

const loadingBox = (text = 'Chargement…') => `<p class="loading" aria-live="polite"><span class="spin"></span> ${esc(text)}</p>`
const errorBox = (msg) => `<p class="alert ko" role="alert">⚠️ ${esc(msg)}</p>`
const okBox = (msg) => `<p class="alert ok" role="status">✅ ${esc(msg)}</p>`

// Carte avec titre (et une zone d'action facultative à droite du titre)
const card = (title, body, { icon = '', action = '', cls = '' } = {}) =>
  `<section class="card ${cls}">${title ? `<div class="card-h"><h2>${icon ? `${icon} ` : ''}${esc(title)}</h2>${action}</div>` : ''}${body}</section>`

// Chiffre clé
const kpi = (icon, label, value, hint = '', accent = false) => `
  <div class="kpi ${accent ? 'accent' : ''}">
    <div class="top"><span>${esc(label)}</span><span class="ico" aria-hidden="true">${icon}</span></div>
    <div class="v">${typeof value === 'number' ? nf(value) : esc(value)}</div>
    ${hint ? `<div class="h">${esc(hint)}</div>` : ''}
  </div>`

// Badge d'état : la couleur dépend du sens du statut
const STATUS_TONE = {
  'confirmée': 'good', 'ouverte': 'good', 'validé': 'good', 'actif': 'good', 'livré': 'good',
  'en attente': 'wait', 'suspendu': 'wait', 'échec': 'wait',
  'retirée': 'done', 'reçu': 'done',
  'expirée': 'off', 'annulée': 'off', 'écoulée': 'off', 'refusé': 'off', 'envoyé': 'off',
}
const badge = (status) => `<span class="st st-${STATUS_TONE[status] || 'off'}">${esc(status)}</span>`

// Barre de progression (pourcentage 0-100)
const progress = (pct, cls = '') => `<div class="bar ${cls}" role="img" aria-label="${Math.round(pct)} %"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>`

// Graphique en barres : data = [{ d: 'Lun', v: 5 }, ...] ; la dernière barre = aujourd'hui
function barChart(data, unit = 'repas') {
  const max = Math.max(...data.map((x) => x.v))
  const top = Math.max(4, Math.ceil(max / 4) * 4)          // échelle ronde : 4, 8, 12…
  const last = data.length - 1
  const lines = [1, 0.5, 0].map((f) => `<div class="gl" style="bottom:${f * 100}%"><span>${Math.round(top * f)}</span></div>`).join('')
  const cols = data.map((x, i) => `
    <div class="col ${i === last ? 'today' : ''}" tabindex="0" aria-label="${esc(i === last ? "Aujourd'hui" : x.d)} : ${x.v} ${esc(unit)}">
      <i style="height:${(x.v / top) * 100}%;min-height:${x.v ? 4 : 0}px"></i>
      <span class="tip ${i === last && x.v ? 'show' : ''}" style="bottom:${(x.v / top) * 100}%">${x.v} ${esc(unit)}</span>
    </div>`).join('')
  const labels = data.map((x, i) => `<span class="${i === last ? 'today' : ''}">${i === last ? 'Auj.' : esc(x.d)}</span>`).join('')
  return `<div class="chart">${lines}${cols}</div><div class="chart-x">${labels}</div>
    ${max === 0 ? `<p class="muted small" style="text-align:center">Aucun ${esc(unit)} sur la période pour l'instant.</p>` : ''}`
}
