/* ===== Restaurant : registre des bénéficiaires proches ===== */
async function restoRegistry() {
  const alive = stillHere()
  let q = ''
  restoSpace(loadingBox())
  const list = await api.get('/api/restaurant/registry')
  if (!alive()) return
  const reachable = list.filter((r) => r.consent && r.status === 'validé').length
  const km = (d) => `${String(d).replace('.', ',')} km`

  restoSpace(`<h1 class="display title">Registre des bénéficiaires</h1>
    <p class="muted">Personnes inscrites autour de votre commerce. Les SMS sont envoyés par Glean : vous n'avez jamais besoin de leur numéro.</p>
    <div class="cols-3" style="margin-top:16px">
      ${kpi('👥', 'Inscrits proches', list.length)}
      ${kpi('✉️', 'Joignables par SMS', reachable)}
      ${kpi('📍', 'Plus proche', list[0] ? km(list[0].dist) : '—')}
    </div>
    ${card('Bénéficiaires', '<div id="reg"></div>', { icon: '👥', action: '<input id="q" aria-label="Rechercher" placeholder="🔍 Nom ou zone" style="padding:6px 14px">' })}`)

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
