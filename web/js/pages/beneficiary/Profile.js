/* ===== Bénéficiaire : mon profil ===== */
async function benProfile() {
  const alive = stillHere()
  let status = ''
  space(loadingBox())
  const b = await api.get('/api/me')
  if (!alive()) return

  const save = async (changes, local) => {
    try {
      await api.patch('/api/me', changes)
      Object.assign(b, local)
      status = 'Modifications enregistrées.'
    } catch (err) {
      status = `⚠️ ${err.message}`
    }
    draw()
  }

  const draw = () => {
    page(`<h1 class="display title">Mon profil</h1>
      ${status ? `<p class="alert ${status.startsWith('⚠️') ? 'ko' : 'ok'}" role="status">${esc(status)}</p>` : ''}
      ${card('Statut du compte', `<p class="ok" style="font-weight:700;margin:0">Compte validé le ${fmtDate(b.validatedOn)}</p>
        <p class="muted small">Votre justificatif a été vérifié par l'administrateur. Il n'est visible que par l'équipe Glean.</p>`, { icon: '🛡️' })}
      <div class="cols-2" style="margin-top:16px">
        ${card('Téléphone', `<form id="phoneForm" class="row" style="flex-wrap:nowrap"><input id="phone" type="tel" aria-label="Numéro de téléphone" value="${esc(b.phone || '')}" style="flex:1;min-width:0"><button class="btn btn-sun btn-sm">Enregistrer</button></form>
          <p class="faint small">Donnée sensible : jamais affichée publiquement. Les SMS d'offres arrivent sur ce numéro.</p>`, { icon: '📞' })}
        ${card('Zone', `<p style="font-weight:700;margin:0">${esc(b.zone || '—')}</p><p class="faint small">Sert à vous prévenir quand une offre est proche. Pour déménager, contactez l'équipe Glean.</p>`, { icon: '📍' })}
      </div>
      ${card('Messages SMS', `<div class="between" style="align-items:center"><div><p style="font-weight:700;margin:0">Recevoir les SMS d'offres</p>
          <p class="muted small" style="margin:4px 0 0">${b.consent ? `Consentement enregistré le ${fmtDate(b.consentOn)}. ` : 'SMS désactivés. '}Répondez STOP à un SMS pour vous désinscrire.</p></div>
          <button class="switch" role="switch" id="sms" aria-checked="${!!b.consent}" aria-label="Recevoir les SMS d'offres"></button></div>`, { icon: '✉️' })}
      ${card('Langue des SMS', `<div class="row">${[['fr', 'Français'], ['ar', 'العربية']].map(([k, l]) => `<button class="pill" data-lang="${k}" aria-pressed="${b.lang === k}">${l}</button>`).join('')}</div>`, { icon: '🌐' })}`)

    $('#phoneForm').onsubmit = (e) => { e.preventDefault(); const phone = $('#phone').value.trim(); save({ phone }, { phone }) }
    $('#sms').onclick = () => save({ smsConsent: !b.consent }, { consent: !b.consent, consentOn: b.consent ? b.consentOn : new Date().toISOString() })
    $$('[data-lang]').forEach((x) => { x.onclick = () => { if (x.dataset.lang !== b.lang) save({ lang: x.dataset.lang }, { lang: x.dataset.lang }) } })
  }
  draw()
}
