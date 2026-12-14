/* ===== Espaces privés : barre latérale ===== */
// La barre latérale (le menu de l'espace) est écrite en HTML dans chaque page de l'espace.
// Il reste seulement à y écrire le nom de la personne connectée et son badge,
// dans <div class="who" id="who"> (le sous-titre de l'espace est déjà dans le HTML).
function fillWho(badgeText = null) {
  const who = $('#who')
  if (!who) return
  const badgeHtml = badgeText ?? (user.role === 'beneficiary' ? 'Compte validé' : user.role === 'admin' ? 'Accès restreint' : '')
  who.querySelector('b').textContent = user.name
  const old = who.querySelector('.badge-ok')
  if (old) old.remove()
  if (badgeHtml) who.insertAdjacentHTML('beforeend', `<span class="badge-ok">${esc(badgeHtml)}</span>`)
}
