/* ===== Bénéficiaire : mon profil (mon-profil.html) ===== */
// Les cartes sont dans mon-profil.html. Ici : afficher les valeurs du compte et enregistrer les changements.
async function benProfile() {
  const b = await api.get('/api/me')

  // Met les valeurs du compte dans la page
  const fill = () => {
    $('#validatedOn').textContent = fmtDate(b.validatedOn)
    $('#phone').value = b.phone || ''
    $('#zone').textContent = b.zone || '—'
    $('#consentText').textContent = `${b.consent ? `Consentement enregistré le ${fmtDate(b.consentOn)}. ` : 'SMS désactivés. '}Répondez STOP à un SMS pour vous désinscrire.`
    $('#sms').setAttribute('aria-checked', !!b.consent)
    $$('[data-lang]').forEach((x) => x.setAttribute('aria-pressed', b.lang === x.dataset.lang))
  }

  const save = async (changes, local) => {
    try {
      await api.patch('/api/me', changes)
      Object.assign(b, local)
      $('#status').innerHTML = '<p class="alert ok" role="status">Modifications enregistrées.</p>'
    } catch (err) {
      $('#status').innerHTML = `<p class="alert ko" role="status">⚠️ ${esc(err.message)}</p>`
    }
    fill()
  }

  $('#phoneForm').onsubmit = (e) => { e.preventDefault(); const phone = $('#phone').value.trim(); save({ phone }, { phone }) }
  $('#sms').onclick = () => save({ smsConsent: !b.consent }, { consent: !b.consent, consentOn: b.consent ? b.consentOn : new Date().toISOString() })
  $$('[data-lang]').forEach((x) => { x.onclick = () => { if (x.dataset.lang !== b.lang) save({ lang: x.dataset.lang }, { lang: x.dataset.lang }) } })
  fill()
}
