/* ===== Bénéficiaire : mes réservations ===== */
let countdownTimer = null

async function benReservations() {
  const alive = stillHere()
  let filter = 'Toutes'
  let msg = ''
  let busy = false
  const ongoing = ['en_attente', 'confirmee']
  space(loadingBox())

  const load = async () => {
    const list = await api.get('/api/me/reservations')
    if (alive()) draw(list)
  }

  const draw = (list) => {
    clearInterval(countdownTimer)
    const pending = list.find((r) => r.statusKey === 'en_attente')
    const ready = list.find((r) => r.statusKey === 'confirmee')
    const shown = list.filter((r) => (filter === 'Toutes' ? true : filter === 'En cours' ? ongoing.includes(r.statusKey) : !ongoing.includes(r.statusKey)))

    page(`<h1 class="display title">Mes réservations</h1>
      <p class="muted">Présentez le code de retrait au restaurant pendant le créneau indiqué.</p>
      ${msg ? `<p class="alert info" role="status">${esc(msg)}</p>` : ''}
      ${pending || ready ? `<div class="cols-2" style="margin-top:16px">
        ${pending ? card('À confirmer', `${badge(pending.status)}<p style="font-weight:700;margin:8px 0 0">${esc(pending.offer)}</p>
          <p class="muted small">${esc(pending.restaurant)} · retrait ${esc(pending.slot)}</p>
          <p class="small muted">Temps restant avant que le repas passe au suivant :</p>
          <p class="big-code" id="cd" data-s="${Number(pending.minutesLeft ?? 0) * 60}" style="font-size:2.6rem">--:--</p>
          <button class="btn btn-sun" data-confirm="${Number(pending.offerId)}" ${busy ? 'disabled' : ''}>✔ Confirmer</button>
          <p class="faint small">Vous pouvez aussi répondre OUI au SMS reçu.</p>`, { icon: '⏳' }) : ''}
        ${ready ? card('Prêt à retirer', `${badge(ready.status)}<p style="font-weight:700;margin:8px 0 0">${esc(ready.offer)}</p>
          <p class="muted small">${esc(ready.restaurant)} · retrait ${esc(ready.slot)}</p>
          <p class="small muted">Code de retrait :</p><p class="big-code">${esc(ready.code)}</p>`, { icon: '🎟️' }) : ''}
      </div>` : ''}
      ${card('Historique', shown.length ? `<ul class="list">${shown.map((r) => `<li class="row" style="flex-wrap:nowrap;gap:14px">
          <div class="thumb">${img(offerImage(r), r.offer)}</div>
          <div style="flex:1;min-width:0">${badge(r.status)}<p style="margin:6px 0 0;font-weight:700"><a href="#/offres/${Number(r.offerId)}">${esc(r.offer)}</a></p>
            <p class="muted small" style="margin:2px 0">${esc(r.restaurant)} · via ${esc(r.canal)} · ${esc(r.date)}</p></div>
          <div style="text-align:right"><p class="display hide-sm" style="font-size:1.3rem;letter-spacing:.08em;margin:0">${esc(r.code)}</p>
            ${ongoing.includes(r.statusKey) ? `<button class="btn btn-sm" data-cancel="${Number(r.id)}" ${busy ? 'disabled' : ''}>✕ Annuler</button>` : ''}</div></li>`).join('')}</ul>`
        : '<p>Rien à afficher ici. <a class="sun" href="#/offres">Voir les offres</a></p>',
      { action: `<div class="row">${['Toutes', 'En cours', 'Terminées'].map((f) => `<button class="pill btn-sm" data-f="${f}" aria-pressed="${filter === f}">${f}</button>`).join('')}</div>` })}`)

    $$('[data-f]').forEach((b) => { b.onclick = () => { filter = b.dataset.f; draw(list) } })
    $$('[data-confirm]').forEach((b) => {
      b.onclick = () => act(async () => {
        const r = await api.post('/api/me/reservations', { offerId: Number(b.dataset.confirm) })
        msg = `Réservation confirmée. Votre code : ${r.code}`
      })
    })
    $$('[data-cancel]').forEach((b) => {
      b.onclick = () => {
        if (!confirm("Annuler cette réservation ? Le repas sera proposé à quelqu'un d'autre.")) return
        act(async () => {
          await api.del(`/api/me/reservations/${b.dataset.cancel}`)
          msg = "Réservation annulée. Merci de libérer le repas pour quelqu'un d'autre."
        })
      }
    })

    // Compte à rebours de la proposition SMS
    const cd = $('#cd')
    if (cd) {
      let s = Number(cd.dataset.s)
      const show = () => { cd.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` }
      show()
      countdownTimer = setInterval(() => { if (!document.body.contains(cd)) return clearInterval(countdownTimer); s = Math.max(0, s - 1); show() }, 1000)
    }
  }

  // Action + rechargement de la liste
  const act = async (fn) => {
    busy = true
    msg = ''
    try { await fn() } catch (err) { msg = err.message }
    busy = false
    await load()
  }

  await load()
}
