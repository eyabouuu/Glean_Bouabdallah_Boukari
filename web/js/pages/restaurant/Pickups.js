/* ===== Restaurant : valider un retrait + réservations de mes dons ===== */
async function restoPickups() {
  const alive = stillHere()
  let filter = null
  const filters = [['Toutes', null], ['À retirer', 'confirmee'], ['En attente', 'en_attente'], ['Retirées', 'retiree'], ['Expirées', 'expiree']]
  restoSpace(loadingBox())

  const load = async () => {
    const list = await api.get('/api/restaurant/reservations')
    if (alive()) draw(list)
  }
  const draw = (list) => {
    const shown = list.filter((r) => !filter || r.statusKey === filter)
    restoSpace(`<h1 class="display title">Valider un retrait</h1>
      <p class="muted">Le bénéficiaire vous montre son code (par SMS ou sur son téléphone). Saisissez-le pour enregistrer le retrait.</p>
      ${card('Code de retrait', `${pickupFormHtml()}<p class="faint small">Chaque code ne fonctionne qu'une fois, et seulement pour vos propres dons.</p>`, { icon: '🔎' })}
      ${card('Réservations de mes dons', shown.length ? `<div class="table"><table><thead><tr><th>Bénéficiaire</th><th>Don</th><th>Canal</th><th>Statut</th><th>Code</th><th>Date</th></tr></thead><tbody>
          ${shown.map((r) => `<tr><td><b>${esc(r.who)}</b></td><td>${esc(r.offer)}</td><td>${esc(r.canal)}</td><td>${badge(r.status)}</td><td style="font-family:Fraunces,serif;letter-spacing:.08em">${esc(r.code)}</td><td class="muted">${esc(r.date)}</td></tr>`).join('')}
          </tbody></table></div>` : '<p class="muted">Aucune réservation à afficher.</p>',
        { icon: '📋', action: `<div class="row">${filters.map(([l, k]) => `<button class="pill btn-sm" data-filter="${k ?? ''}" aria-pressed="${filter === k}">${l}</button>`).join('')}</div>` })}
      <p class="faint small">Les codes ne s'affichent qu'une fois le repas retiré : c'est le bénéficiaire qui doit présenter le sien.</p>`)
    $$('[data-filter]').forEach((b) => { b.onclick = () => { filter = b.dataset.filter || null; draw(list) } })
    bindPickupForm(load)
  }
  await load()
}
