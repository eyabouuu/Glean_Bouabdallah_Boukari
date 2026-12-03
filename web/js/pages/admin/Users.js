/* ===== Admin : utilisateurs (suspendre / réactiver) ===== */
async function adminUsers() {
  const alive = stillHere()
  const ROLE = { beneficiaire: 'bénéficiaire', restaurant: 'restaurateur' }
  let q = ''
  let role = 'Tous'
  space(loadingBox())
  const list = await api.get('/api/admin/users')
  if (!alive()) return

  space(`<h1 class="display title">Utilisateurs</h1>
    ${card('Comptes', '<div id="users"></div><p class="faint small">Les numéros de téléphone sont des données sensibles : ils n\'apparaissent pas dans cette liste.</p>',
      { action: `<div class="row"><input id="q" aria-label="Rechercher un utilisateur" placeholder="🔍 Rechercher" style="padding:6px 14px">
        <select id="role" aria-label="Filtrer par rôle" style="padding:6px 14px">${['Tous', 'bénéficiaire', 'restaurateur'].map((r) => `<option>${r}</option>`).join('')}</select></div>` })}`)

  const draw = () => {
    const shown = list.filter((u) => (role === 'Tous' || ROLE[u.role] === role) && `${u.name} ${u.email}`.toLowerCase().includes(q.toLowerCase()))
    $('#users').innerHTML = shown.length ? `<div class="table"><table><thead><tr><th>Nom</th><th>E-mail</th><th>Rôle</th><th>Ville</th><th>Statut</th><th></th></tr></thead><tbody>
      ${shown.map((u) => `<tr><td><b>${esc(u.name)}</b></td><td>${esc(u.email)}</td><td>${esc(ROLE[u.role] || u.role)}</td><td>${esc(u.city)}</td><td>${badge(u.status)}</td>
        <td style="text-align:right"><button class="btn btn-sm" data-toggle="${Number(u.id)}">${u.status === 'actif' ? 'Suspendre' : 'Réactiver'}</button></td></tr>`).join('')}</tbody></table></div>`
      : "<p class=\"muted\">Aucun compte validé pour l'instant.</p>"
    $$('[data-toggle]').forEach((b) => {
      b.onclick = async () => {
        const u = list.find((x) => x.id === Number(b.dataset.toggle))
        const status = u.status === 'actif' ? 'suspendu' : 'actif'
        if (status === 'suspendu' && !confirm(`Suspendre le compte de ${u.name} ? La session sera coupée immédiatement.`)) return
        try { await api.patch(`/api/admin/accounts/${u.id}/status`, { status }); u.status = status; draw() } catch (err) { toast(err.message, false) }
      }
    })
  }
  $('#q').oninput = (e) => { q = e.target.value; draw() }
  $('#role').onchange = (e) => { role = e.target.value; draw() }
  draw()
}
