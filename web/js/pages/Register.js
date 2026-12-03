/* ===== Demande de compte (bénéficiaire ou restaurant) ===== */
function register() {
  let type = 'beneficiary'
  let gps = null // position exacte si l'utilisateur l'a partagée
  const field = (id, label, attrs = '', full = false) => `<div class="field ${full ? 'full' : ''}"><label for="${id}">${label}</label><input id="${id}" name="${id}" ${attrs}></div>`
  const proofTypes = [['carte_etudiant', 'Carte étudiante'], ['cin', 'CIN'], ['autre', 'Document attestant de la pauvreté']]

  const draw = () => {
    const isBen = type === 'beneficiary'
    app.innerHTML = `<main class="wrap" style="max-width:820px">
      <h1 class="display" style="font-size:clamp(2.6rem,6vw,3.4rem)">Demander un compte</h1>
      <p class="muted">Le site est ouvert à tous en lecture. Seules les personnes en difficulté (avec justificatif) et les commerces validés ont un compte.</p>
      <div class="row" role="tablist" aria-label="Type de compte" style="margin-top:20px">
        ${[['beneficiary', 'Je cherche des repas'], ['restaurant', 'Je donne des invendus']].map(([k, l]) => `<button type="button" class="pill" role="tab" data-t="${k}" aria-pressed="${type === k}">${l}</button>`).join('')}
      </div>
      <form id="f" novalidate>
        ${card(isBen ? 'Vos informations' : 'Votre commerce', `<div class="form-grid">
          ${isBen
            ? field('firstName', 'Prénom', 'autocomplete="given-name"') + field('lastName', 'Nom', 'autocomplete="family-name"')
              + field('birthDate', 'Date de naissance', 'type="date"') + field('cin', 'Numéro de CIN (8 chiffres)', 'inputmode="numeric" maxlength="8"')
            : field('restaurantName', 'Nom du commerce') + field('managerName', 'Nom du responsable', 'autocomplete="name"')
              + field('taxId', 'Matricule fiscal / registre de commerce') + field('openingHours', 'Horaires', 'placeholder="08h00 – 22h00"')}
          ${field('phone', 'Téléphone', 'type="tel" placeholder="+216 …" autocomplete="tel"')}
          ${field('email', 'Adresse e-mail', 'type="email" autocomplete="email"')}
          ${field('password', 'Mot de passe (8 caractères minimum)', 'type="password" autocomplete="new-password"')}
          ${isBen ? '<div class="field"><label for="lang">Langue des SMS</label><select id="lang" name="lang"><option value="fr">Français</option><option value="ar">العربية</option></select></div>' : ''}
        </div>`)}
        ${card(isBen ? 'Où habitez-vous ?' : 'Où se trouve le commerce ?', `<div class="form-grid">
          <div class="field"><label for="city">Ville</label><select id="city" name="city">${CITIES.map((c) => `<option>${esc(c.name)}</option>`).join('')}</select></div>
          ${field('address', isBen ? 'Adresse ou quartier' : 'Adresse du commerce', 'autocomplete="street-address"')}
        </div>
        <button type="button" class="btn" id="locate" style="margin-top:14px">📍 Utiliser ma position exacte</button>
        <p class="muted small" id="gpsMsg" aria-live="polite">${gps ? 'Position exacte enregistrée.' : isBen ? 'Votre position sert uniquement à vous prévenir des offres proches. Sans position exacte, le centre de la ville est utilisé.' : 'La position permet de prévenir les bénéficiaires proches de vos dons.'}</p>`, { icon: '📍' })}
        ${isBen ? card('Justificatif', `<div class="field"><label for="proofType">Type de document</label><select id="proofType" name="proofType">${proofTypes.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></div>
          <label class="drop" for="proofFile" style="margin-top:14px"><span>📄</span><span id="fileName">Choisir le scan (JPG, PNG ou PDF, 5 Mo maximum)</span></label>
          <input id="proofFile" name="proofFile" type="file" accept="image/jpeg,image/png,application/pdf" class="sr-only">
          <p class="muted small">Votre document n'est visible que par l'administrateur, qui vérifie votre situation avant d'activer le compte.</p>`, { icon: '🛡️' })
          + card('', '<label class="check"><input type="checkbox" id="smsConsent" checked> J’accepte de recevoir des SMS d’offres. Je pourrai me désinscrire en répondant STOP.</label>') : ''}
        <div id="err"></div>
        <button class="btn btn-sun" id="go" style="margin-top:16px;padding:14px 30px">Envoyer ma demande</button>
        <p class="muted small">Déjà un compte ? <a class="sun" href="#/connexion" style="text-decoration:underline">Se connecter</a></p>
      </form></main>`

    $$('[data-t]').forEach((b) => { b.onclick = () => { type = b.dataset.t; gps = null; draw() } })
    const file = $('#proofFile')
    if (file) file.onchange = () => { $('#fileName').textContent = file.files[0]?.name || 'Choisir le scan' }
    $('#locate').onclick = () => {
      if (!navigator.geolocation) { $('#gpsMsg').textContent = 'Votre navigateur ne permet pas la géolocalisation.'; return }
      $('#gpsMsg').textContent = 'Recherche de votre position…'
      navigator.geolocation.getCurrentPosition(
        (p) => { gps = { lat: p.coords.latitude.toFixed(6), lng: p.coords.longitude.toFixed(6) }; $('#gpsMsg').textContent = 'Position exacte enregistrée.' },
        () => { $('#gpsMsg').textContent = 'Position refusée : le centre de la ville choisie sera utilisé.' },
        { timeout: 10000 },
      )
    }
    $('#f').onsubmit = submit
  }

  const submit = async (e) => {
    e.preventDefault()
    const isBen = type === 'beneficiary'
    const v = formData(e.target)
    const file = $('#proofFile')?.files[0]
    const errs = []
    if (isBen) {
      if (!v.firstName?.trim() || !v.lastName?.trim()) errs.push('Indiquez votre prénom et votre nom.')
      if (!v.birthDate) errs.push('Indiquez votre date de naissance.')
      if (!/^\d{8}$/.test(v.cin || '')) errs.push('Le numéro de CIN doit contenir 8 chiffres.')
      if (!file) errs.push('Joignez le scan de votre justificatif.')
      else if (file.size > 5 * 1024 * 1024) errs.push('Le fichier dépasse 5 Mo.')
    } else {
      if (!v.restaurantName?.trim()) errs.push('Indiquez le nom du commerce.')
      if (!v.managerName?.trim()) errs.push('Indiquez le nom du responsable.')
      if (!v.taxId?.trim()) errs.push('Indiquez le matricule fiscal ou le registre de commerce.')
    }
    if (!/^\S+@\S+\.\S+$/.test(v.email || '')) errs.push('Adresse e-mail invalide.')
    if (!/^\+?[0-9 ]{8,15}$/.test((v.phone || '').trim())) errs.push('Numéro de téléphone invalide (8 chiffres minimum).')
    if ((v.password || '').length < 8) errs.push('Mot de passe : 8 caractères minimum.')
    if (!v.address?.trim()) errs.push(isBen ? 'Indiquez votre adresse ou quartier.' : "Indiquez l'adresse du commerce.")
    if (errs.length) { $('#err').innerHTML = `<div class="alert ko" role="alert"><ul>${errs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`; return }

    const city = CITIES.find((c) => c.name === v.city)
    const form = new FormData()
    const add = (k, val) => form.append(k, val)
    add('role', isBen ? 'beneficiaire' : 'restaurant')
    for (const k of ['email', 'phone', 'password', 'address', 'city']) add(k, (v[k] || '').trim())
    add('latitude', gps?.lat ?? city.lat)
    add('longitude', gps?.lng ?? city.lng)
    if (isBen) {
      for (const k of ['firstName', 'lastName', 'birthDate', 'cin', 'proofType', 'lang']) add(k, (v[k] || '').trim())
      add('smsConsent', $('#smsConsent').checked ? 'true' : 'false')
      add('proofFile', file)
    } else {
      for (const k of ['restaurantName', 'managerName', 'taxId', 'openingHours']) add(k, (v[k] || '').trim())
    }
    $('#go').disabled = true
    $('#go').textContent = 'Envoi…'
    try {
      await api.post('/api/auth/register', form)
      app.innerHTML = `<main class="wrap" style="max-width:600px;text-align:center">${card('', `<p style="font-size:2.6rem;margin:0">✅</p>
        <h1 class="display" style="font-size:2.4rem;margin-top:8px">Demande envoyée</h1>
        <p class="muted">${isBen ? 'Un administrateur vérifie votre justificatif.' : 'Un administrateur vérifie votre commerce.'} Vous pourrez vous connecter dès que votre compte sera validé.</p>
        <a class="btn btn-sun" href="#/" style="margin-top:12px">Retour à l'accueil</a>`)}</main>`
    } catch (err) {
      $('#err').innerHTML = errorBox(err.message)
      $('#go').disabled = false
      $('#go').textContent = 'Envoyer ma demande'
    }
  }

  draw()
}
