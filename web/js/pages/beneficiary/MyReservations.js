/* ===== Bénéficiaire : mes réservations (mes-reservations.html) ===== */
// Le titre, la carte "Historique" et ses filtres sont dans le HTML. Ici : remplir #current et #history,
// gérer Confirmer / Annuler et le compte à rebours de la proposition SMS.
let countdownTimer = null

async function benReservations() {
  let filter = 'Toutes'
  let busy = false
  let list = []
  const ongoing = ['en_attente', 'confirmee']

  const say = (text) => { $('#msg').innerHTML = text ? `<p class="alert info" role="status">${esc(text)}</p>` : '' }
  const load = async () => { list = await api.get('/api/me/reservations'); draw() }

  // Filtres (boutons déjà dans le HTML)
  $$('[data-f]').forEach((b) => {
    b.onclick = () => {
      filter = b.dataset.f
      $$('[data-f]').forEach((x) => x.setAttribute('aria-pressed', x === b))
      draw()
    }
  })

  const draw = () => {
    clearInterval(countdownTimer)
    const pending = list.find((r) => r.statusKey === 'en_attente')
    const ready = list.find((r) => r.statusKey === 'confirmee')
    const shown = list.filter((r) => (filter === 'Toutes' ? true : filter === 'En cours' ? ongoing.includes(r.statusKey) : !ongoing.includes(r.statusKey)))

    $('#current').innerHTML = pending || ready ? `<div class="cols-2" style="margin-top:16px">
      ${pending ? card('À confirmer', `${badge(pending.status)}<p style="font-weight:700;margin:8px 0 0">${esc(pending.offer)}</p>
        <p class="muted small">${esc(pending.restaurant)} · retrait ${esc(pending.slot)}</p>
        <p class="small muted">Temps restant avant que le repas passe au suivant :</p>
        <p class="big-code" id="cd" data-s="${Number(pending.minutesLeft ?? 0) * 60}" style="font-size:2.6rem">--:--</p>
        <button class="btn btn-sun" data-confirm="${Number(pending.offerId)}" ${busy ? 'disabled' : ''}>✔ Confirmer</button>
        <p class="faint small">Vous pouvez aussi répondre OUI au SMS reçu.</p>`, { icon: '⏳' }) : ''}
      ${ready ? card('Prêt à retirer', `${badge(ready.status)}<p style="font-weight:700;margin:8px 0 0">${esc(ready.offer)}</p>
        <p class="muted small">${esc(ready.restaurant)} · retrait ${esc(ready.slot)}</p>
        <p class="small muted">Code de retrait :</p><p class="big-code">${esc(ready.code)}</p>`, { icon: '🎟️' }) : ''}
    </div>` : ''

    $('#history').innerHTML = shown.length ? `<ul class="list">${shown.map((r) => `<li class="row" style="flex-wrap:nowrap;gap:14px">
        <div class="thumb">${img(offerImage(r), r.offer)}</div>
        <div style="flex:1;min-width:0">${badge(r.status)}<p style="margin:6px 0 0;font-weight:700"><a href="offre.html?id=${Number(r.offerId)}">${esc(r.offer)}</a></p>
          <p class="muted small" style="margin:2px 0">${esc(r.restaurant)} · via ${esc(r.canal)} · ${esc(r.date)}</p></div>
        <div style="text-align:right"><p class="display hide-sm" style="font-size:1.3rem;letter-spacing:.08em;margin:0">${esc(r.code)}</p>
          ${ongoing.includes(r.statusKey) ? `<button class="btn btn-sm" data-cancel="${Number(r.id)}" ${busy ? 'disabled' : ''}>✕ Annuler</button>` : ''}</div></li>`).join('')}</ul>`
      : '<p>Rien à afficher ici. <a class="sun" href="offres.html">Voir les offres</a></p>'

    $$('[data-confirm]').forEach((b) => {
      b.onclick = () => act(async () => {
        const r = await api.post('/api/me/reservations', { offerId: Number(b.dataset.confirm) })
        return `Réservation confirmée. Votre code : ${r.code}`
      })
    })
    $$('[data-cancel]').forEach((b) => {
      b.onclick = () => {
        if (!confirm("Annuler cette réservation ? Le repas sera proposé à quelqu'un d'autre.")) return
        act(async () => {
          await api.del(`/api/me/reservations/${b.dataset.cancel}`)
          return "Réservation annulée. Merci de libérer le repas pour quelqu'un d'autre."
        })
      }
    })

    // Compte à rebours de la proposition SMS
    const cd = $('#cd')
    if (cd) {
      let s = Number(cd.dataset.s)
      const show = () => { cd.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` }
      show()
      countdownTimer = setInterval(() => { s = Math.max(0, s - 1); show() }, 1000)
    }
  }

  // Action, puis rechargement de la liste et message
  const act = async (fn) => {
    busy = true
    say('')
    draw()
    let text
    try { text = await fn() } catch (err) { text = err.message }
    busy = false
    await load()
    say(text)
  }

  await load()
}
