/* ===== Barre de navigation ===== */
const NAV_BY_ROLE = {
  beneficiary: [['#/espace', 'Mon espace'], ['#/chatbot', 'Chatbot']],
  restaurant: [['#/restaurant', 'Espace restaurant']],
  admin: [['#/admin', 'Administration']],
}

function nav() {
  const dark = document.documentElement.dataset.theme !== 'light'
  const here = location.hash || '#/'
  const links = [['#/offres', 'Offres'], ...(user ? NAV_BY_ROLE[user.role] : [])]
  $('#nav').innerHTML = `
    <div class="l"><a class="logo" href="#/">Glean</a>
      ${links.map(([h, l]) => `<a class="hide-sm ${here.startsWith(h) ? 'on' : ''}" href="${h}">${esc(l)}</a>`).join('')}</div>
    <div class="r"><button class="btn" id="theme" aria-label="${dark ? 'Passer au thème clair' : 'Passer au thème sombre'}">${dark ? '☀️' : '🌙'}</button>
      ${user
        ? `<span class="muted hide-sm">${esc(user.name)}</span><button class="btn" id="out">Déconnexion</button>`
        : `<a class="btn hide-sm" href="#/connexion">Connexion</a><a class="btn btn-ivory" href="#/inscription">Inscription</a>`}</div>`
  $('#theme').onclick = () => {
    const next = dark ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try { localStorage.setItem('glean-theme', next) } catch (e) { /* stockage indisponible */ }
    nav()
  }
  const out = $('#out')
  if (out) out.onclick = () => { signOut(); location.hash = '#/'; route() }
}
