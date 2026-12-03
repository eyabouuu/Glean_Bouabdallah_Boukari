/* ===== Restaurant : tableau de bord ===== */
let restoLevel = '' // niveau affiché dans la barre latérale (mis à jour quand on le connaît)
const restoSpace = (content) => space(content, restoLevel ? `Niveau ${restoLevel}` : '')

// Formulaire "valider un retrait" (réutilisé par le tableau de bord et la page Retraits)
// Le message du dernier retrait est gardé ici : la page se redessine après un retrait réussi.
let lastPickupMsg = ''
const pickupFormHtml = () => {
  const msg = lastPickupMsg
  lastPickupMsg = ''   // affiché une seule fois
  return `<form id="pickup" class="row"><input id="code" aria-label="Code de retrait" placeholder="GL-0000" style="width:150px;font-family:Fraunces,serif;letter-spacing:.1em;text-transform:uppercase">
  <button class="btn btn-ivory">Valider</button></form><div id="pickupMsg" aria-live="polite">${msg}</div>`
}
function bindPickupForm(onDone) {
  $('#pickup').onsubmit = async (e) => {
    e.preventDefault()
    const code = $('#code').value.trim()
    if (!code) return
    try {
      const r = await api.post('/api/restaurant/pickups/verify', { code })
      lastPickupMsg = okBox(`${r.code} validé : ${r.who} récupère « ${r.offer} ». +10 points.`)
      $('#pickupMsg').innerHTML = lastPickupMsg
      $('#code').value = ''
      if (onDone) await onDone()
      lastPickupMsg = ''
    } catch (err) {
      $('#pickupMsg').innerHTML = errorBox(err.message)
    }
  }
}

async function restoDashboard() {
  const alive = stillHere()
  restoSpace(loadingBox())
  const s = await api.get('/api/restaurant/stats')
  if (!alive()) return
  restoLevel = s.level.cur.name
  const { cur, next, pct } = s.level

  restoSpace(`<div class="between"><div><p class="muted" style="margin:0">Tableau de bord</p><h1 class="display title">${esc(s.name)}</h1></div>
      <div class="row"><a class="btn" href="#/restaurant/registre">👥 Registre</a><a class="btn btn-sun" href="#/restaurant/publier">➕ Publier un don</a></div></div>
    <div class="cols-3" style="margin-top:20px">
      ${kpi('🍽️', 'Repas donnés', s.mealsGiven, `Taux d'écoulement : ${s.sellRate} %`, true)}
      <div class="kpi"><div class="top"><span>Niveau</span><span class="ico">🏅</span></div><div class="v sun">${esc(cur.name)}</div>
        ${progress(pct, 'sunbar')}<div class="h">${nf(s.points)} points${next ? `, encore ${nf(next.min - s.points)} pour le niveau ${esc(next.name)}` : ''}</div></div>
      <div class="kpi" style="background:var(--ivory);color:var(--forest)"><div class="top"><span>Prévision pour demain</span><span class="ico">📈</span></div>
        <div class="v">${nf(s.forecastTomorrow)}</div><div class="h">repas en surplus estimés (moyenne des 7 derniers jours). Produisez un peu moins pour limiter les restes.</div></div>
    </div>
    <div class="cols-2" style="margin-top:16px">
      ${card('Repas retirés, 7 derniers jours', barChart(s.week), { action: `<span class="muted small">Total : <b>${s.week.reduce((t, w) => t + w.v, 0)}</b></span>` })}
      ${card('Mes derniers dons', s.recent.length ? `<ul class="list">${s.recent.map((r) => `<li class="between" style="align-items:center">
          <div><a href="#/offres/${Number(r.id)}" style="font-weight:700">${esc(r.title)}</a><p class="muted small" style="margin:2px 0 0">${Number(r.left)}/${Number(r.qty)} restants${r.held ? ` · ${Number(r.held)} proposés par SMS` : ''}</p></div>${badge(r.status)}</li>`).join('')}</ul>`
        : '<p class="muted">Aucun don publié. <a class="sun" href="#/restaurant/publier">Publier le premier</a></p>')}
    </div>
    ${card('Valider un retrait', `<p class="muted" style="margin-top:0">Saisissez le code présenté par le bénéficiaire.</p>${pickupFormHtml()}`, { icon: '🔎' })}`)
  bindPickupForm(() => restoDashboard())
}
