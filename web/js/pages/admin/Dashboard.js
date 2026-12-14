/* ===== Admin : vue d'ensemble (admin.html) ===== */
// Les titres et les cartes sont dans admin.html. Ici : charger les chiffres et remplir chaque zone.
async function adminDashboard() {
  const a = await api.get('/api/admin/stats')
  const d = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  $('#today').textContent = d.charAt(0).toUpperCase() + d.slice(1)

  if (a.pending > 0) $('#pendingBtn').innerHTML = `<a class="btn btn-sun" href="admin-validations.html">🛡️ ${Number(a.pending)} demande(s) à valider</a>`

  $('#kpis').innerHTML = kpi('🍽️', 'Repas donnés', a.meals, `+${a.mealsToday} aujourd'hui`, true)
    + kpi('👥', 'Personnes aidées', a.people, `${a.beneficiaries} bénéficiaires actifs`)
    + kpi('🌱', 'Nourriture sauvée', `${nf(a.kg)} kg`, 'Estimation : 0,5 kg par repas')
    + kpi('🏪', 'Restaurants actifs', a.restaurants, `${a.openOffers} offre(s) en cours`)

  // À traiter : chaque ligne est un lien vers la page où l'on agit
  const todo = (href, icon, count, label, urgent) => `<a href="${href}" class="between" style="align-items:center;border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin-top:8px">
      <span>${icon} ${esc(label)}</span><b class="display ${urgent ? 'sun' : ''}" style="font-size:1.4rem">${Number(count)} ›</b></a>`
  $('#todo').innerHTML = `${a.pending === 0 ? '<p class="alert ok" style="margin-top:0">✅ Aucune inscription en attente : tout est à jour.</p>' : ''}
    ${todo('admin-validations.html', '🛡️', a.pendingBeneficiaries, 'Justificatifs à vérifier', a.pendingBeneficiaries > 0)}
    ${todo('admin-validations.html', '🏪', a.pendingRestaurants, 'Commerces à valider', a.pendingRestaurants > 0)}
    ${todo('admin-offres.html', '📦', a.openOffers, `Offres ouvertes (${a.openPortions} portions)`)}
    ${todo('admin-offres.html', '🎟️', a.toPickup, 'Repas réservés, pas encore retirés')}`

  $('#week').innerHTML = barChart(a.week)
  $('#weekTotal').textContent = a.week.reduce((s, w) => s + w.v, 0)

  // Entonnoir SMS : propositions -> OUI -> codes
  const base = a.sms.proposals
  const funnel = [['Propositions envoyées', a.sms.proposals], ['Réponses « OUI »', a.sms.yes], ['Codes de retrait envoyés', a.sms.codes]]
  $('#sms').innerHTML = `${funnel.map(([l, v], i) => `<div style="margin-top:10px"><div class="between small"><span>${l}</span><span><b>${Number(v)}</b>${i ? ` <span class="muted">${pctOf(v, base)} %</span>` : ''}</span></div>${progress(base ? Math.min(100, pctOf(v, base)) : 0)}</div>`).join('')}
    <div class="cols-3" style="margin-top:16px;text-align:center;gap:6px">${[['Sans réponse', a.sms.expired], ['STOP', a.sms.stop], ["Échecs d'envoi", a.sms.failed]].map(([l, v]) => `<div><b class="display" style="font-size:1.5rem">${Number(v)}</b><p class="muted small" style="margin:0">${l}</p></div>`).join('')}</div>`

  $('#recent').innerHTML = a.recent.length ? `<ul class="list">${a.recent.map((r) => `<li class="between" style="align-items:flex-start;flex-wrap:nowrap">
      <div style="min-width:0"><p style="margin:0;font-weight:700" class="small">${esc(r.who)} · ${esc(r.offer)}</p><p class="faint small" style="margin:2px 0 0">${esc(r.restaurant)} · ${esc(r.canal)} · ${esc(r.date)}</p></div>${badge(r.status)}</li>`).join('')}</ul>`
    : "<p class=\"muted\">Aucune réservation pour l'instant.</p>"

  const best = a.topRestaurants[0]?.meals || 1
  $('#top').innerHTML = a.topRestaurants.length ? a.topRestaurants.map((r, i) => `<div style="margin-top:10px"><div class="between small"><span><b style="font-family:Fraunces,serif;margin-right:8px">${i + 1}</b>${esc(r.name)}</span><b>${Number(r.meals)}</b></div>${progress(pctOf(r.meals, best), 'sunbar')}</div>`).join('')
    : '<p class="muted">Aucun restaurant actif.</p>'
}
