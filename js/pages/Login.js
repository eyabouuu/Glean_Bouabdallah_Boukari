/* ===== Connexion (connexion.html) : vérifiée par le serveur ===== */
// Le formulaire est dans connexion.html. Ici : vérifier les champs, envoyer, puis aller dans son espace.
function login() {
  if (user) { location.href = user.home; return }   // déjà connecté : direction son espace
  $('#f').onsubmit = async (e) => {
    e.preventDefault()
    const email = $('#e').value.trim()
    const password = $('#p').value
    if (!/^\S+@\S+\.\S+$/.test(email)) { $('#err').innerHTML = errorBox('Saisissez une adresse e-mail valide.'); return }
    if (!password) { $('#err').innerHTML = errorBox('Saisissez votre mot de passe.'); return }
    $('#go').disabled = true
    $('#go').textContent = 'Connexion…'
    try {
      // Le rôle (bénéficiaire, restaurant, admin) vient du compte : pas besoin de le choisir
      const u = await signIn(email, password)
      location.href = u.home
    } catch (err) {
      $('#err').innerHTML = errorBox(err.message)
      $('#go').disabled = false
      $('#go').textContent = 'Se connecter'
    }
  }
}
