/* ===== Détail d'une offre + réservation (offre.html?id=148) ===== */
// Le HTML (structure, cartes) est dans offre.html. Ici : lire le numéro dans l'adresse,
// charger l'offre, remplir la page, et gérer le bouton "Réclamer un repas".
async function detail() {
  const id = Number(new URLSearchParams(location.search).get('id'))   // "?id=148" -> 148
  if (!Number.isInteger(id) || id < 1) throw new Error('Offre introuvable.')
  const isBen = user?.role === 'beneficiary'
  const [o, all, me] = await Promise.all([
    api.get(`/api/offers/${id}`),
    api.get('/api/offers'),
    isBen ? api.get('/api/me').catch(() => null) : null,
  ])
  let code = null
  let claimError = ''
  let busy = false

  // Remplir la page
  document.title = `${o.title} · Glean`
  $('#photo').innerHTML = img(offerImage(o), o.title)
  $('#meta').textContent = `${o.restaurant} · ${o.category}`
  $('#title').textContent = o.title
  if (o.desc) { $('#desc').textContent = o.desc; $('#desc').hidden = false }
  $('#pickupInfo').innerHTML = `<p>🕒 Créneau : ${esc(o.slot)}</p>${o.distance ? `<p>📍 À ${esc(o.distance)} de vous</p>` : ''}<p>🏪 ${esc(o.restaurant)}${o.address ? ` · ${esc(o.address)}, ${esc(o.city)}` : ''}</p>`
  $('#allergens').innerHTML = o.allergens.length ? o.allergens.map((a) => `<span class="tag">${esc(a)}</span>`).join('') : '<p class="muted">Aucun allergène déclaré.</p>'
  const others = all.filter((x) => x.id !== o.id).sort(byDistance).slice(0, 3)
  if (others.length) $('#others').innerHTML = `<h2 class="display" style="font-size:2rem;margin:60px 0 20px">Autres offres près de vous</h2><div class="grid">${others.map((x) => offerCard(x, true)).join('')}</div>`

  // La zone d'action change selon la situation (réservé, plus rien, visiteur…)
  const action = () => {
    const open = o.status === 'ouverte' && o.qty > 0
    // Plus rien de libre, mais des repas attendent la réponse d'un SMS : ils peuvent revenir en ligne
    const waiting = o.status === 'ouverte' && o.qty < 1 && o.held > 0
    if (code) return `<div class="code"><p>Repas réservé. Montrez ce code au restaurant :</p><b>${esc(code)}</b><small>Code à usage unique, valable pendant le créneau. Retrouvez-le dans « <a href="mes-reservations.html" style="text-decoration:underline">Mes réservations</a> ».</small></div>`
    if (waiting) {
      return '<p class="sun"><b>Tous les repas restants sont en cours de proposition par SMS.</b></p><p class="muted"><small>Un repas refusé ou sans réponse sous 30 min est remis en ligne : revenez dans quelques minutes.</small></p>'
    }
    if (!open) {
      return `<p class="sun"><b>${o.status === 'ecoulee' || o.qty < 1 ? 'Offre terminée : tous les repas sont partis.'
        : o.status === 'retiree' ? 'Cette offre a été retirée par le restaurant.' : 'Le créneau de retrait de cette offre est terminé.'}</b></p>`
    }
    if (isBen) {
      return `<button class="btn btn-sun" id="claim" style="padding:16px 32px" ${busy ? 'disabled' : ''}>${busy ? 'Réservation…' : 'Réclamer un repas'}</button>
        ${claimError ? errorBox(claimError) : ''}
        <p class="muted"><small>Limite : ${me?.dailyLimit ?? 2} réservations par jour${me ? ` (${me.todayCount} aujourd'hui)` : ''}. Don gratuit, sans contrepartie.</small></p>`
    }
    if (user) return '<p class="muted">Seuls les bénéficiaires validés peuvent réclamer un repas.</p>'
    return `<p>🔒 Pour réclamer ce repas, connectez-vous avec un compte bénéficiaire validé.</p>
      <div class="row"><a class="btn btn-sun" href="connexion.html">Se connecter</a><a class="btn" href="inscription.html">Demander un compte</a></div>`
  }

  const draw = () => {
    $('#qty').innerHTML = `${Number(o.qty)} <small style="font-size:1.1rem;opacity:.7;font-weight:600">repas restants sur ${Number(o.total)}</small>${o.held > 0 ? `<br><small class="muted" style="font-size:.95rem;font-weight:600">+ ${Number(o.held)} en cours de proposition par SMS</small>` : ''}`
    $('#fill').innerHTML = progress(pctOf(o.qty, o.total))
    $('#act').innerHTML = action()
    const c = $('#claim')
    if (c) {
      c.onclick = async () => {
        busy = true; claimError = ''; draw()
        try {
          const r = await api.post('/api/me/reservations', { offerId: o.id })
          code = r.code
          o.qty = r.qtyLeft
          o.held = r.held ?? o.held
          if (r.qtyLeft === 0 && !o.held) o.status = 'ecoulee'
        } catch (err) {
          claimError = err.message
        }
        busy = false
        draw()
      }
    }
  }
  draw()
}
