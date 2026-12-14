/* ===== Admin : modération des offres (admin-offres.html) ===== */
// La carte et les filtres de statut sont dans le HTML. Ici : charger les offres, remplir #list, bouton Retirer.
async function adminOffers() {
  let status = ''   // '' = toutes, sinon ouverte, ecoulee, expiree, retiree
  const say = (text) => { $('#msg').innerHTML = text ? `<p class="alert info" role="status">${esc(text)}</p>` : '' }

  const load = async () => {
    const list = await api.get(`/api/admin/offers${status ? `?status=${status}` : ''}`)
    $('#count').textContent = list.length
    $('#list').innerHTML = list.length ? `<div class="table"><table><thead><tr><th>Offre</th><th>Restaurant</th><th>Stock</th><th>Créneau</th><th>Statut</th><th></th></tr></thead><tbody>
        ${list.map((o) => `<tr><td><a href="offre.html?id=${Number(o.id)}"><b>${esc(o.title)}</b></a></td><td>${esc(o.restaurant)}</td><td>${Number(o.qty)}/${Number(o.total)}</td>
          <td style="white-space:nowrap">${esc(o.slot)}</td><td>${badge(o.statusLabel)}</td>
          <td style="text-align:right">${['ouverte', 'ecoulee'].includes(o.status) ? `<button class="btn btn-sm" data-withdraw="${Number(o.id)}">Retirer</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`
      : '<p class="muted">Aucune offre.</p>'
    $$('[data-withdraw]').forEach((b) => {
      b.onclick = async () => {
        if (!confirm('Retirer cette offre ? Les réservations en cours seront annulées.')) return
        let text
        try {
          const r = await api.patch(`/api/admin/offers/${b.dataset.withdraw}/withdraw`)
          text = `Offre retirée : ${r.cancelled} réservation(s) annulée(s), ${r.notified} bénéficiaire(s) prévenu(s) par SMS.`
        } catch (err) { text = err.message }
        await load()
        say(text)
      }
    })
  }

  $$('[data-st]').forEach((b) => {
    b.onclick = () => {
      status = b.dataset.st
      $$('[data-st]').forEach((x) => x.setAttribute('aria-pressed', x === b))
      say('')
      load().catch((err) => toast(err.message, false))
    }
  })
  await load()
}
