/* ===== Connexion (vraie : vérifiée par le serveur) ===== */
function login() {
  if (user) { location.hash = user.home; return }
  app.innerHTML = `<main class="wrap"><form class="box card" id="f" novalidate>
    <h1 class="display" style="font-size:2.6rem">Connexion</h1>
    <p class="muted">Accédez à votre espace Glean.</p>
    <label for="e" class="muted"><small>Adresse e-mail</small></label><input id="e" type="email" autocomplete="email" required>
    <label for="p" class="muted"><small>Mot de passe</small></label><input id="p" type="password" autocomplete="current-password" required>
    <div id="err"></div>
    <button class="btn btn-sun" id="go" style="width:100%;padding:14px;justify-content:center;margin-top:6px">Se connecter</button>
    <p class="muted"><small>Vous êtes dirigé automatiquement vers votre espace : bénéficiaire, restaurateur ou administration. Un compte doit d'abord être validé par l'équipe Glean.</small></p>
    <p class="muted"><small>Pas encore de compte ? <a class="sun" href="#/inscription" style="text-decoration:underline">Faire une demande</a></small></p></form></main>`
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
      location.hash = u.home
    } catch (err) {
      $('#err').innerHTML = errorBox(err.message)
      $('#go').disabled = false
      $('#go').textContent = 'Se connecter'
    }
  }
}
