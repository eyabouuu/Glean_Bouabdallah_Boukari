/* ===== Restaurant : registre des bénéficiaires proches (restaurant-registre.html) ===== */
// Le titre, la carte et la recherche sont dans le HTML. Ici : remplir #kpis et le tableau #reg.
async function restoRegistry() {
  restoBadge()
  let q = ''
  const list = await api.get('/api/restaurant/registry')
  const reachable = list.filter((r) => r.consent && r.status === 'validé').length
  const km = (d) => `${String(d).replace('.', ',')} km`

  $('#kpis').innerHTML = kpi('👥', 'Inscrits proches', list.length)
    + kpi('✉️', 'Joignables par SMS', reachable)
    + kpi('📍', 'Plus proche', list[0] ? km(list[0].dist) : '—')

  const draw = () => {
    const shown = list.filter((r) => `${r.name} ${r.zone}`.toLowerCase().includes(q.toLowerCase()))
    $('#reg').innerHTML = shown.length ? `<div class="table"><table><thead><tr><th>Nom</th><th>Téléphone</th><th>Zone</th><th>Distance</th><th>Langue</th><th>SMS</th><th>Statut</th></tr></thead><tbody>
      ${shown.map((r) => `<tr><td><b>${esc(r.name)}</b></td><td class="muted">${esc(r.phone)}</td><td>${esc(r.zone)}</td><td>${km(r.dist)}</td>
        <td>${r.lang === 'ar' ? 'العربية' : 'Français'}</td><td>${r.consent ? 'Oui' : 'Non'}</td><td>${badge(r.status)}</td></tr>`).join('')}</tbody></table></div>`
      : "<p class=\"muted\">Aucun bénéficiaire inscrit près de chez vous pour l'instant.</p>"
  }
  $('#q').oninput = (e) => { q = e.target.value; draw() }
  draw()
}
