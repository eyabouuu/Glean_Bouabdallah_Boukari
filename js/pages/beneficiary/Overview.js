/* ===== Bénéficiaire : vue d'ensemble (espace.html) ===== */
// Les titres et les cartes sont dans espace.html. Ici : charger les données et remplir #kpis, #next, #near, #info.
async function benOverview() {
  const [b, reservations, offers] = await Promise.all([api.get('/api/me'), api.get('/api/me/reservations'), api.get('/api/offers')])

  const active = reservations.filter((r) => ['en_attente', 'confirmee'].includes(r.statusKey))
  const next = active.find((r) => r.statusKey === 'confirmee')
  const pending = active.find((r) => r.statusKey === 'en_attente')
  const near = offers.filter((o) => o.qty > 0).slice(0, 3)

  const resaBlock = (r, extra) => `<div class="row" style="align-items:flex-start;gap:16px;flex-wrap:nowrap">
      <div class="thumb">${img(offerImage(r), r.offer)}</div>
      <div>${badge(r.status)}<p style="margin:8px 0 0;font-weight:700;font-family:Fraunces,serif;font-size:1.15rem">${esc(r.offer)}</p>
        <p class="muted small" style="margin:2px 0">${esc(r.restaurant)} · 🕒 ${esc(r.slot)}</p>${extra}</div></div>`

  $('#firstName').textContent = `, ${b.firstName}`
  $('#limit').textContent = Number(b.dailyLimit)
  $('#kpis').innerHTML = kpi('🍽️', 'Repas reçus', b.mealsReceived, 'Depuis votre inscription')
    + kpi('📅', "Aujourd'hui", `${b.todayCount} / ${b.dailyLimit}`, b.todayCount >= b.dailyLimit ? 'Limite atteinte, à demain !' : `Encore ${b.dailyLimit - b.todayCount} repas possible(s)`)
    + kpi('🎟️', 'Réservations en cours', active.length, pending ? 'Une proposition SMS attend votre réponse' : 'Codes à présenter au restaurant', active.length > 0)

  $('#next').innerHTML = next
    ? resaBlock(next, `<p class="big-code" style="font-size:2rem;margin-top:6px">${esc(next.code)}</p>`)
    : pending
      ? resaBlock(pending, `<p class="small" style="margin:6px 0">Proposition reçue par SMS, encore ${Number(pending.minutesLeft)} min pour répondre.</p><a class="btn btn-sun btn-sm" href="mes-reservations.html">Confirmer ce repas</a>`)
      : '<p class="muted">Aucun retrait prévu. <a class="sun" href="offres.html">Voir les offres</a></p>'

  $('#near').innerHTML = near.length ? `<div class="grid">${near.map((o) => offerCard(o, true)).join('')}</div>`
    : "<p class=\"muted\">Pas d'offre disponible pour le moment. Vous recevrez un SMS dès qu'un don est publié près de chez vous.</p>"

  $('#info').textContent = `${b.phone || 'Pas de téléphone'} · ${b.zone} · SMS en ${b.lang === 'ar' ? 'arabe' : 'français'}${b.consent ? '' : ' (désactivés)'}`
}
