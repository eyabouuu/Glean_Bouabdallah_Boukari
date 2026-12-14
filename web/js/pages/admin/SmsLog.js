/* ===== Admin : journal des SMS + simulateur + état du téléphone (admin-sms.html) ===== */
// Les cartes, le simulateur et les filtres sont dans le HTML. Ici : remplir #banner, #kpis, #log.
async function adminSms() {
  let dir = 'Tous'
  let log = []
  const ACTIONS = {
    reservee: 'Réservation confirmée, code envoyé.', termine: 'Plus de portion : « Offre terminée » envoyé.',
    limite: 'Limite du jour atteinte, SMS envoyé.', expiree: 'Proposition expirée, SMS envoyé.',
    aucune: 'Aucune proposition en cours pour ce numéro.', stop: 'Désinscription enregistrée.',
    aide: "Message non compris : SMS d'aide envoyé.", ignore: 'Numéro inconnu ou compte inactif : rien envoyé.',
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

  // Tableau des messages (filtré par sens : envoyé / reçu)
  const drawLog = () => {
    const shown = log.filter((s) => dir === 'Tous' || s.dir === dir)
    $('#log').innerHTML = shown.length ? `<div class="table"><table><thead><tr><th>Date</th><th>Sens</th><th>Bénéficiaire</th><th>Contenu</th><th>Statut</th></tr></thead><tbody>
        ${shown.map((s) => `<tr><td style="white-space:nowrap">${esc(s.date)}</td><td>${badge(s.dir)}</td><td style="white-space:nowrap">${esc(s.who)}</td><td dir="auto" style="max-width:380px">${esc(s.text)}</td><td>${badge(s.status)}</td></tr>`).join('')}
        </tbody></table></div>` : "<p class=\"muted\">Aucun SMS pour l'instant.</p>"
  }

  const load = async () => {
    const [l, st] = await Promise.all([api.get('/api/admin/sms?limit=200'), api.get('/api/admin/sms/status').catch(() => null)])
    log = l
    $('#banner').innerHTML = statusBanner(st)
    $('#kpis').innerHTML = kpi('📤', 'Envoyés', log.filter((s) => s.dir === 'envoyé').length)
      + kpi('📥', 'Reçus', log.filter((s) => s.dir === 'reçu').length)
      + kpi('⚠️', 'Échecs', log.filter((s) => s.status === 'échec').length)
    drawLog()
  }

  $$('[data-dir]').forEach((b) => {
    b.onclick = () => {
      dir = b.dataset.dir
      $$('[data-dir]').forEach((x) => x.setAttribute('aria-pressed', x === b))
      drawLog()
    }
  })
  $('#reload').onclick = () => { $('#simResult').textContent = ''; load().catch((err) => toast(err.message, false)) }
  $('#sim').onsubmit = async (e) => {
    e.preventDefault()
    let text
    try {
      const r = await api.post('/api/admin/sms/simulate', { from: $('#from').value, body: $('#body').value })
      text = `${ACTIONS[r.action] || r.action}${r.code ? ` (${r.code})` : ''}`
    } catch (err) { text = err.message }
    $('#simResult').textContent = text
    load().catch((err) => toast(err.message, false))
  }
  await load()
}
