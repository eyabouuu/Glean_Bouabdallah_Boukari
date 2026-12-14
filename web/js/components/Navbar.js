/* ===== Barre de navigation (le haut de chaque page) ===== */
// Elle change selon qui est connecté : visiteur (Connexion / Inscription) ou compte (Déconnexion).
// Elle est donc dessinée par JavaScript dans la balise <header id="nav"> de chaque page HTML.
const NAV_BY_ROLE = {
  beneficiary: [['espace.html', 'Mon espace'], ['assistant.html', 'Assistant']],
  restaurant: [['restaurant.html', 'Espace restaurant']],
  admin: [['admin.html', 'Administration']],
}

// Nom du fichier de la page actuelle : "offres.html" (ou "index.html" pour l'adresse "/")
const currentFile = () => location.pathname.split('/').pop() || 'index.html'

function nav() {
  const dark = document.documentElement.dataset.theme !== 'light'
  const here = currentFile()
  const links = [['offres.html', 'Offres'], ...(user ? NAV_BY_ROLE[user.role] : [])]
  $('#nav').innerHTML = `
    <div class="l"><a class="logo" href="index.html">Glean</a>
      ${links.map(([h, l]) => `<a class="hide-sm ${here === h ? 'on' : ''}" href="${h}">${esc(l)}</a>`).join('')}</div>
    <div class="r"><button class="btn" id="theme" aria-label="${dark ? 'Passer au thème clair' : 'Passer au thème sombre'}">${dark ? '☀️' : '🌙'}</button>
      ${user
        ? `<span class="muted hide-sm">${esc(user.name)}</span><button class="btn" id="out">Déconnexion</button>`
        : '<a class="btn hide-sm" href="connexion.html">Connexion</a><a class="btn btn-ivory" href="inscription.html">Inscription</a>'}</div>`
  $('#theme').onclick = () => {
    const next = dark ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try { localStorage.setItem('glean-theme', next) } catch (e) { /* stockage indisponible */ }
    nav()
  }
  const out = $('#out')
  if (out) out.onclick = () => { signOut(); location.href = 'index.html' }
}
