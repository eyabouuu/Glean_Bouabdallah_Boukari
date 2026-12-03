/* ===== Admin : vue d'ensemble ===== */
async function adminDashboard() {
  const alive = stillHere()
  space(loadingBox())
  const a = await api.get('/api/admin/stats')
  if (!alive()) return
  const d = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
  const today = d.charAt(0).toUpperCase() + d.slice(1)

  const todo = (href, icon, count, label, urgent) => `<a href="${href}" class="between" style="align-items:center;border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin-top:8px">
      <span>${icon} ${esc(label)}</span><b class="display ${urgent ? 'sun' : ''}" style="font-size:1.4rem">${Number(count)} ›</b></a>`
  const base = a.sms.proposals
  const funnel = [['Propositions envoyées', a.sms.proposals], ['Réponses « OUI »', a.sms.yes], ['Codes de retrait envoyés', a.sms.codes]]
  const best = a.topRestaurants[0]?.meals || 1

  space(`<div class="between"><div><p class="muted" style="margin:0">${today}</p><h1 class="display title">Vue d'ensemble</h1>
      <p class="muted" style="margin:4px 0 0">Impact de la plateforme et éléments à traiter.</p></div>
      ${a.pending > 0 ? `<a class="btn btn-sun" href="#/admin/validations">🛡️ ${Number(a.pending)} demande(s) à valider</a>` : ''}</div>
    <div class="cols-4" style="margin-top:20px">
      ${kpi('🍽️', 'Repas donnés', a.meals, `+${a.mealsToday} aujourd'hui`, true)}
      ${kpi('👥', 'Personnes aidées', a.people, `${a.beneficiaries} bénéficiaires actifs`)}
      ${kpi('🌱', 'Nourriture sauvée', `${nf(a.kg)} kg`, 'Estimation : 0,5 kg par repas')}
      ${kpi('🏪', 'Restaurants actifs', a.restaurants, `${a.openOffers} offre(s) en cours`)}
    </div>
    <div class="cols-2" style="margin-top:16px">
      ${card('À traiter', `${a.pending === 0 ? '<p class="alert ok" style="margin-top:0">✅ Aucune inscription en attente : tout est à jour.</p>' : ''}
        ${todo('#/admin/validations', '🛡️', a.pendingBeneficiaries, 'Justificatifs à vérifier', a.pendingBeneficiaries > 0)}
        ${todo('#/admin/validations', '🏪', a.pendingRestaurants, 'Commerces à valider', a.pendingRestaurants > 0)}
        ${todo('#/admin/offres', '📦', a.openOffers, `Offres ouvertes (${a.openPortions} portions)`)}
        ${todo('#/admin/offres', '🎟️', a.toPickup, 'Repas réservés, pas encore retirés')}`, { icon: '🛡️' })}
      ${card('Repas donnés, 7 derniers jours', barChart(a.week), { action: `<span class="muted small">Total : <b>${a.week.reduce((s, w) => s + w.v, 0)}</b></span>` })}
    </div>
    <div class="cols-3" style="margin-top:16px">
      ${card('SMS', `${funnel.map(([l, v], i) => `<div style="margin-top:10px"><div class="between small"><span>${l}</span><span><b>${Number(v)}</b>${i ? ` <span class="muted">${pctOf(v, base)} %</span>` : ''}</span></div>${progress(base ? Math.min(100, pctOf(v, base)) : 0)}</div>`).join('')}
        <div class="cols-3" style="margin-top:16px;text-align:center;gap:6px">${[['Sans réponse', a.sms.expired], ['STOP', a.sms.stop], ["Échecs d'envoi", a.sms.failed]].map(([l, v]) => `<div><b class="display" style="font-size:1.5rem">${Number(v)}</b><p class="muted small" style="margin:0">${l}</p></div>`).join('')}</div>`,
        { icon: '✉️', action: '<a class="sun small" href="#/admin/sms" style="text-decoration:underline">Journal</a>' })}
      ${card('Activité récente', a.recent.length ? `<ul class="list">${a.recent.map((r) => `<li class="between" style="align-items:flex-start;flex-wrap:nowrap">
          <div style="min-width:0"><p style="margin:0;font-weight:700" class="small">${esc(r.who)} · ${esc(r.offer)}</p><p class="faint small" style="margin:2px 0 0">${esc(r.restaurant)} · ${esc(r.canal)} · ${esc(r.date)}</p></div>${badge(r.status)}</li>`).join('')}</ul>`
        : "<p class=\"muted\">Aucune réservation pour l'instant.</p>", { icon: '⚡' })}
      ${card('Meilleurs donateurs', a.topRestaurants.length ? a.topRestaurants.map((r, i) => `<div style="margin-top:10px"><div class="between small"><span><b style="font-family:Fraunces,serif;margin-right:8px">${i + 1}</b>${esc(r.name)}</span><b>${Number(r.meals)}</b></div>${progress(pctOf(r.meals, best), 'sunbar')}</div>`).join('')
        : '<p class="muted">Aucun restaurant actif.</p>', { icon: '🏆' })}
    </div>`)
}
