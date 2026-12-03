/* ===== Admin : valider les inscriptions ===== */
async function adminValidations() {
  const alive = stillHere()
  let msg = ''
  space(loadingBox())
  const list = await api.get('/api/admin/pending')
  if (!alive()) return

  const details = (d) => `<dl class="small muted" style="display:grid;grid-template-columns:auto 1fr;gap:2px 12px;margin:8px 0 0">${Object.entries(d).map(([k, v]) => `<dt class="faint">${esc(k)}</dt><dd style="margin:0">${esc(v)}</dd>`).join('')}</dl>`
  const buttons = (p) => `<div class="row" style="flex-direction:column;align-items:stretch"><button class="btn btn-glean btn-sm" data-ok="${Number(p.id)}">Valider</button><button class="btn btn-sm" data-ko="${Number(p.id)}">Refuser</button></div>`

  const draw = () => {
    const proofs = list.filter((p) => p.role === 'beneficiaire')
    const restos = list.filter((p) => p.role === 'restaurant')
    space(`<h1 class="display title">Validations</h1>
      <p class="muted">Vérifiez les justificatifs et les commerces avant d'activer les comptes.</p>
      ${msg ? okBox(msg) : ''}
      ${card(`Justificatifs (${proofs.length})`, proofs.length ? `<ul class="list">${proofs.map((p) => `<li class="row" style="align-items:flex-start;flex-wrap:wrap;gap:16px">
          <button class="drop" data-proof="${Number(p.id)}" style="width:150px;height:110px;background:none;color:inherit">📄<span class="small">Ouvrir le ${p.proof?.type === 'pdf' ? 'PDF' : 'scan'}<br><span class="faint">réservé à l'admin</span></span></button>
          <div style="flex:1;min-width:220px"><p class="display" style="font-size:1.3rem;margin:0">${esc(p.name)}</p>
            <p class="muted small" style="margin:2px 0">${esc(p.email)} · ${esc(p.phone || 'sans téléphone')} · ${esc(p.city)} · reçu le ${fmtDateTime(p.date)}</p>${details(p.details)}</div>
          ${buttons(p)}</li>`).join('')}</ul>` : '<p class="muted">Aucun justificatif en attente.</p>', { icon: '🛡️' })}
      ${card(`Restaurants (${restos.length})`, restos.length ? `<ul class="list">${restos.map((r) => `<li class="between" style="align-items:flex-start">
          <div><p class="display" style="font-size:1.3rem;margin:0">${esc(r.name)}</p><p class="muted small" style="margin:2px 0">${esc(r.email)} · ${esc(r.city)} · demande du ${fmtDateTime(r.date)}</p>${details(r.details)}</div>
          ${buttons(r)}</li>`).join('')}</ul>` : '<p class="muted">Aucun commerce en attente.</p>', { icon: '🏪' })}`)

    const decide = async (id, ok) => {
      const p = list.find((x) => x.id === id)
      try {
        await api.patch(`/api/admin/accounts/${id}/status`, { status: ok ? 'actif' : 'refuse' })
        list.splice(list.indexOf(p), 1)
        msg = ok ? `Compte de ${p.name} validé : la connexion est maintenant possible.` : `Demande de ${p.name} refusée.`
      } catch (err) { msg = ''; toast(err.message, false) }
      draw()
    }
    $$('[data-ok]').forEach((b) => { b.onclick = () => decide(Number(b.dataset.ok), true) })
    $$('[data-ko]').forEach((b) => { b.onclick = () => decide(Number(b.dataset.ko), false) })
    // Justificatif : fichier protégé -> on le récupère avec le jeton, puis on l'ouvre dans un onglet
    $$('[data-proof]').forEach((b) => {
      b.onclick = async () => {
        const tab = window.open('', '_blank')
        try {
          const url = await api.fileUrl(`/api/admin/accounts/${b.dataset.proof}/proof`)
          if (tab) tab.location.replace(url); else window.open(url, '_blank')
        } catch (err) { tab?.close(); toast(err.message, false) }
      }
    })
  }
  draw()
}
