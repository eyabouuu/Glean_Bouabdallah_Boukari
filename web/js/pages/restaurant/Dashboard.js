/* ===== Restaurant : tableau de bord (restaurant.html) ===== */
// Les titres, les cartes et le formulaire de retrait sont dans restaurant.html.
// Ici : charger les chiffres et remplir #name, #kpis, #week, #recent.
async function restoDashboard() {
  restoBadge()
  const load = async () => {
    const s = await api.get('/api/restaurant/stats')
    const { cur, next, pct } = s.level
    showLevel(cur.name)

    $('#name').textContent = s.name
    $('#kpis').innerHTML = kpi('🍽️', 'Repas donnés', s.mealsGiven, `Taux d'écoulement : ${s.sellRate} %`, true)
      + `<div class="kpi"><div class="top"><span>Niveau</span><span class="ico">🏅</span></div><div class="v sun">${esc(cur.name)}</div>
        ${progress(pct, 'sunbar')}<div class="h">${nf(s.points)} points${next ? `, encore ${nf(next.min - s.points)} pour le niveau ${esc(next.name)}` : ''}</div></div>`
      + forecastCard(s.forecast)
    $('#week').innerHTML = barChart(s.week)
    $('#weekTotal').textContent = s.week.reduce((t, w) => t + w.v, 0)
    $('#recent').innerHTML = s.recent.length ? `<ul class="list">${s.recent.map((r) => `<li class="between" style="align-items:center">
        <div><a href="offre.html?id=${Number(r.id)}" style="font-weight:700">${esc(r.title)}</a><p class="muted small" style="margin:2px 0 0">${Number(r.left)}/${Number(r.qty)} restants${r.held ? ` · ${Number(r.held)} proposés par SMS` : ''}</p></div>${badge(r.status)}</li>`).join('')}</ul>`
      : '<p class="muted">Aucun don publié. <a class="sun" href="restaurant-publier.html">Publier le premier</a></p>'
  }
  bindPickupForm(load)   // après un retrait validé : on recharge les chiffres
  await load()
}
