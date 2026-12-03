/* ===== Admin : journal des SMS + simulateur + état du téléphone ===== */
async function adminSms() {
  const alive = stillHere()
  let dir = 'Tous'
  let simResult = ''
  const ACTIONS = {
    reservee: 'Réservation confirmée, code envoyé.', termine: 'Plus de portion : « Offre terminée » envoyé.',
    limite: 'Limite du jour atteinte, SMS envoyé.', expiree: 'Proposition expirée, SMS envoyé.',
    aucune: 'Aucune proposition en cours pour ce numéro.', stop: 'Désinscription enregistrée.',
    aide: "Message non compris : SMS d'aide envoyé.", ignore: 'Numéro inconnu ou compte inactif : rien envoyé.',
  }
  space(loadingBox())

  const load = async () => {
    const [log, st] = await Promise.all([api.get('/api/admin/sms?limit=200'), api.get('/api/admin/sms/status').catch(() => null)])
    if (alive()) draw(log, st)
  }

  const statusBanner = (s) => {
    if (!s) return ''
    if (s.provider === 'android') {
      return s.gateway?.ok
        ? '<p class="alert ok" role="status">📱 Envoi RÉEL par le téléphone Android : connecté. Les SMS partent vraiment.</p>'
        : "<p class=\"alert ko\" role=\"status\">⚠️ Envoi réel par téléphone Android, mais le téléphone ne répond pas : les SMS échoueront. Vérifiez que l'appli est démarrée et branchée.</p>"
    }
    if (s.provider === 'twilio') return '<p class="alert ok" role="status">📱 Envoi RÉEL via Twilio.</p>'
    return '<p class="alert info" role="status">🧪 Mode simulation : aucun SMS ne part réellement (SMS_PROVIDER=simulation dans le .env).</p>'
  }

  const draw = (log, st) => {
    const shown = log.filter((s) => dir === 'Tous' || s.dir === dir)
    space(`<h1 class="display title">Journal des SMS</h1>
      <p class="muted">Traçabilité de chaque SMS envoyé ou reçu.</p>
      ${statusBanner(st)}
      <div class="cols-3" style="margin-top:16px">
        ${kpi('📤', 'Envoyés', log.filter((s) => s.dir === 'envoyé').length)}
        ${kpi('📥', 'Reçus', log.filter((s) => s.dir === 'reçu').length)}
        ${kpi('⚠️', 'Échecs', log.filter((s) => s.status === 'échec').length)}
      </div>
      ${card('Simuler une réponse SMS', `<form id="sim" class="row"><input id="from" aria-label="Numéro de l'expéditeur" placeholder="+216 20 123 456">
          <input id="body" aria-label="Message" value="OUI" style="width:110px"><button class="btn btn-sun">Recevoir</button></form>
        ${simResult ? `<p class="ok small" role="status">${esc(simResult)}</p>` : ''}
        <p class="faint small">Pour la démo : tapez le numéro d'un bénéficiaire et « OUI » ou « STOP », comme s'il répondait au SMS.</p>`, { icon: '🧪' })}
      ${card('Messages', shown.length ? `<div class="table"><table><thead><tr><th>Date</th><th>Sens</th><th>Bénéficiaire</th><th>Contenu</th><th>Statut</th></tr></thead><tbody>
          ${shown.map((s) => `<tr><td style="white-space:nowrap">${esc(s.date)}</td><td>${badge(s.dir)}</td><td style="white-space:nowrap">${esc(s.who)}</td><td dir="auto" style="max-width:380px">${esc(s.text)}</td><td>${badge(s.status)}</td></tr>`).join('')}
          </tbody></table></div>` : "<p class=\"muted\">Aucun SMS pour l'instant.</p>",
        { icon: '✉️', action: `<div class="row">${['Tous', 'envoyé', 'reçu'].map((d) => `<button class="pill btn-sm" data-dir="${d}" aria-pressed="${dir === d}">${d}</button>`).join('')}<button class="btn btn-sm" id="reload" aria-label="Actualiser">↻</button></div>` })}`)

    $$('[data-dir]').forEach((b) => { b.onclick = () => { dir = b.dataset.dir; draw(log, st) } })
    $('#reload').onclick = () => { simResult = ''; load() }
    $('#sim').onsubmit = async (e) => {
      e.preventDefault()
      try {
        const r = await api.post('/api/admin/sms/simulate', { from: $('#from').value, body: $('#body').value })
        simResult = `${ACTIONS[r.action] || r.action}${r.code ? ` (${r.code})` : ''}`
      } catch (err) { simResult = err.message }
      load()
    }
  }
  await load()
}
