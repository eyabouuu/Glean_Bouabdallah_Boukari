/* ===== Demande de compte (inscription.html) : bénéficiaire ou restaurant ===== */
// Tous les champs sont dans inscription.html. Ceux marqués data-for="beneficiary" ou
// data-for="restaurant" s'affichent selon l'onglet choisi. Ici : onglets, ville, GPS, envoi.
function register() {
  let type = 'beneficiary'
  let gps = null // position exacte si l'utilisateur l'a partagée

  const gpsHint = () => (gps ? 'Position exacte enregistrée.' : type === 'beneficiary'
    ? 'Votre position sert uniquement à vous prévenir des offres proches. Sans position exacte, le centre de la ville est utilisé.'
    : 'La position permet de prévenir les bénéficiaires proches de vos dons.')

  // Changer d'onglet : on cache / montre les champs, sans redessiner la page
  const show = () => {
    $$('[data-t]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === type))
    $$('[data-for]').forEach((el) => { el.hidden = el.dataset.for !== type })
    $('#gpsMsg').textContent = gpsHint()
  }
  $$('[data-t]').forEach((b) => { b.onclick = () => { type = b.dataset.t; gps = null; show() } })

  // Liste des villes (js/data/cities.js)
  $('#city').innerHTML = CITIES.map((c) => `<option>${esc(c.name)}</option>`).join('')

  const file = $('#proofFile')
  file.onchange = () => { $('#fileName').textContent = file.files[0]?.name || 'Choisir le scan' }

  $('#locate').onclick = () => {
    if (!navigator.geolocation) { $('#gpsMsg').textContent = 'Votre navigateur ne permet pas la géolocalisation.'; return }
    $('#gpsMsg').textContent = 'Recherche de votre position…'
    navigator.geolocation.getCurrentPosition(
      (p) => { gps = { lat: p.coords.latitude.toFixed(6), lng: p.coords.longitude.toFixed(6) }; $('#gpsMsg').textContent = 'Position exacte enregistrée.' },
      () => { $('#gpsMsg').textContent = 'Position refusée : le centre de la ville choisie sera utilisé.' },
      { timeout: 10000 },
    )
  }

  $('#f').onsubmit = async (e) => {
    e.preventDefault()
    const isBen = type === 'beneficiary'
    const v = formData(e.target)
    const proof = file.files[0]
    const errs = []
    if (isBen) {
      if (!v.firstName?.trim() || !v.lastName?.trim()) errs.push('Indiquez votre prénom et votre nom.')
      if (!v.birthDate) errs.push('Indiquez votre date de naissance.')
      if (!/^\d{8}$/.test(v.cin || '')) errs.push('Le numéro de CIN doit contenir 8 chiffres.')
      if (!proof) errs.push('Joignez le scan de votre justificatif.')
      else if (proof.size > 5 * 1024 * 1024) errs.push('Le fichier dépasse 5 Mo.')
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

    // On envoie seulement les champs du type choisi (FormData : il y a un fichier)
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
      add('proofFile', proof)
    } else {
      for (const k of ['restaurantName', 'managerName', 'taxId', 'openingHours']) add(k, (v[k] || '').trim())
    }
    $('#go').disabled = true
    $('#go').textContent = 'Envoi…'
    try {
      await api.post('/api/auth/register', form)
      $('#app').innerHTML = `<main class="wrap" style="max-width:600px;text-align:center">${card('', `<p style="font-size:2.6rem;margin:0">✅</p>
        <h1 class="display" style="font-size:2.4rem;margin-top:8px">Demande envoyée</h1>
        <p class="muted">${isBen ? 'Un administrateur vérifie votre justificatif.' : 'Un administrateur vérifie votre commerce.'} Vous pourrez vous connecter dès que votre compte sera validé.</p>
        <a class="btn btn-sun" href="index.html" style="margin-top:12px">Retour à l'accueil</a>`)}</main>`
    } catch (err) {
      $('#err').innerHTML = errorBox(err.message)
      $('#go').disabled = false
      $('#go').textContent = 'Envoyer ma demande'
    }
  }

  show()
}
