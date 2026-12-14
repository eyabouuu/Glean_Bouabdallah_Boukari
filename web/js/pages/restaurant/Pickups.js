/* ===== Restaurant : valider un retrait + réservations de mes dons (restaurant-retraits.html) ===== */
// Le formulaire du code et les filtres sont dans le HTML. Ici : remplir le tableau #list.
async function restoPickups() {
  restoBadge()
  let filter = ''   // '' = toutes, sinon un statut (confirmee, en_attente…)
  let list = []

  const draw = () => {
    const shown = list.filter((r) => !filter || r.statusKey === filter)
    $('#list').innerHTML = shown.length ? `<div class="table"><table><thead><tr><th>Bénéficiaire</th><th>Don</th><th>Canal</th><th>Statut</th><th>Code</th><th>Date</th></tr></thead><tbody>
        ${shown.map((r) => `<tr><td><b>${esc(r.who)}</b></td><td>${esc(r.offer)}</td><td>${esc(r.canal)}</td><td>${badge(r.status)}</td><td style="font-family:Fraunces,serif;letter-spacing:.08em">${esc(r.code)}</td><td class="muted">${esc(r.date)}</td></tr>`).join('')}
        </tbody></table></div>` : '<p class="muted">Aucune réservation à afficher.</p>'
  }
  const load = async () => { list = await api.get('/api/restaurant/reservations'); draw() }

  $$('[data-filter]').forEach((b) => {
    b.onclick = () => {
      filter = b.dataset.filter
      $$('[data-filter]').forEach((x) => x.setAttribute('aria-pressed', x === b))
      draw()
    }
  })
  bindPickupForm(load)   // après un retrait validé : on recharge la liste
  await load()
}
