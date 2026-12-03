/* ===== Admin : modération des offres ===== */
async function adminOffers() {
  const alive = stillHere()
  let status = ''
  let msg = ''
  const filters = [['Toutes', ''], ['Ouvertes', 'ouverte'], ['Écoulées', 'ecoulee'], ['Expirées', 'expiree'], ['Retirées', 'retiree']]
  space(loadingBox())

  const load = async () => {
    const list = await api.get(`/api/admin/offers${status ? `?status=${status}` : ''}`)
    if (!alive()) return
    space(`<h1 class="display title">Offres</h1>
      <p class="muted">Toutes les offres publiées. Retirez celles qui ne respectent pas les règles.</p>
      ${msg ? `<p class="alert info" role="status">${esc(msg)}</p>` : ''}
      ${card(`Offres (${list.length})`, list.length ? `<div class="table"><table><thead><tr><th>Offre</th><th>Restaurant</th><th>Stock</th><th>Créneau</th><th>Statut</th><th></th></tr></thead><tbody>
          ${list.map((o) => `<tr><td><a href="#/offres/${Number(o.id)}"><b>${esc(o.title)}</b></a></td><td>${esc(o.restaurant)}</td><td>${Number(o.qty)}/${Number(o.total)}</td>
            <td style="white-space:nowrap">${esc(o.slot)}</td><td>${badge(o.statusLabel)}</td>
            <td style="text-align:right">${['ouverte', 'ecoulee'].includes(o.status) ? `<button class="btn btn-sm" data-withdraw="${Number(o.id)}">Retirer</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`
        : '<p class="muted">Aucune offre.</p>',
        { icon: '🍽️', action: `<div class="row">${filters.map(([l, k]) => `<button class="pill btn-sm" data-st="${k}" aria-pressed="${status === k}">${l}</button>`).join('')}</div>` })}`)
    $$('[data-st]').forEach((b) => { b.onclick = () => { status = b.dataset.st; msg = ''; load() } })
    $$('[data-withdraw]').forEach((b) => {
      b.onclick = async () => {
        if (!confirm('Retirer cette offre ? Les réservations en cours seront annulées.')) return
        try {
          const r = await api.patch(`/api/admin/offers/${b.dataset.withdraw}/withdraw`)
          msg = `Offre retirée : ${r.cancelled} réservation(s) annulée(s), ${r.notified} bénéficiaire(s) prévenu(s) par SMS.`
        } catch (err) { msg = err.message }
        load()
      }
    })
  }
  await load()
}
