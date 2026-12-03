/* ===== Bénéficiaire : vue d'ensemble ===== */
async function benOverview() {
  const alive = stillHere()
  space(loadingBox())
  const [b, reservations, offers] = await Promise.all([api.get('/api/me'), api.get('/api/me/reservations'), api.get('/api/offers')])
  if (!alive()) return

  const active = reservations.filter((r) => ['en_attente', 'confirmee'].includes(r.statusKey))
  const next = active.find((r) => r.statusKey === 'confirmee')
  const pending = active.find((r) => r.statusKey === 'en_attente')
  const near = offers.filter((o) => o.qty > 0).slice(0, 3)

  const resaBlock = (r, extra) => `<div class="row" style="align-items:flex-start;gap:16px;flex-wrap:nowrap">
      <div class="thumb">${img(offerImage(r), r.offer)}</div>
      <div>${badge(r.status)}<p style="margin:8px 0 0;font-weight:700;font-family:Fraunces,serif;font-size:1.15rem">${esc(r.offer)}</p>
        <p class="muted small" style="margin:2px 0">${esc(r.restaurant)} · 🕒 ${esc(r.slot)}</p>${extra}</div></div>`

  page(`<h1 class="display title">Bonjour, ${esc(b.firstName)}</h1>
    <p class="muted">Voici l'essentiel de votre espace.</p>
    <div class="cols-3" style="margin-top:20px">
      ${kpi('🍽️', 'Repas reçus', b.mealsReceived, 'Depuis votre inscription')}
      ${kpi('📅', "Aujourd'hui", `${b.todayCount} / ${b.dailyLimit}`, b.todayCount >= b.dailyLimit ? 'Limite atteinte, à demain !' : `Encore ${b.dailyLimit - b.todayCount} repas possible(s)`)}
      ${kpi('🎟️', 'Réservations en cours', active.length, pending ? 'Une proposition SMS attend votre réponse' : 'Codes à présenter au restaurant', active.length > 0)}
    </div>
    <div class="cols-2" style="margin-top:16px">
      ${card('Prochain retrait', next
        ? resaBlock(next, `<p class="big-code" style="font-size:2rem;margin-top:6px">${esc(next.code)}</p>`)
        : pending
          ? resaBlock(pending, `<p class="small" style="margin:6px 0">Proposition reçue par SMS, encore ${Number(pending.minutesLeft)} min pour répondre.</p><a class="btn btn-sun btn-sm" href="#/mes-reservations">Confirmer ce repas</a>`)
          : '<p class="muted">Aucun retrait prévu. <a class="sun" href="#/offres">Voir les offres</a></p>', { icon: '🎟️' })}
      ${card('Rappels', `<ul class="muted" style="margin:0;padding-left:18px;line-height:1.9">
        <li>Répondez <b>OUI</b> au SMS dans les <b>30 minutes</b>.</li><li>Répondez <b>STOP</b> pour ne plus recevoir de SMS.</li>
        <li>Votre code de retrait est à usage unique.</li><li>Maximum ${Number(b.dailyLimit)} réservations par jour.</li></ul>`, { icon: '💬' })}
    </div>
    ${card('Offres proches de vous', near.length ? `<div class="grid">${near.map((o) => offerCard(o, true)).join('')}</div>`
      : "<p class=\"muted\">Pas d'offre disponible pour le moment. Vous recevrez un SMS dès qu'un don est publié près de chez vous.</p>",
      { icon: '📍', action: '<a class="sun small" href="#/offres" style="text-decoration:underline">Tout voir</a>' })}
    ${card('Mes informations', `<p class="small">${esc(b.phone || 'Pas de téléphone')} · ${esc(b.zone)} · SMS en ${b.lang === 'ar' ? 'arabe' : 'français'}${b.consent ? '' : ' (désactivés)'}</p>
      <a class="sun small" href="#/mon-profil" style="text-decoration:underline">Modifier mon profil</a>`, { icon: '📞' })}`)
}
