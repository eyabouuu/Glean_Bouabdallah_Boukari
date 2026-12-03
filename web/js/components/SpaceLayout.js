/* ===== Mise en page des espaces privés : barre latérale + contenu ===== */
const SPACE_MENUS = {
  beneficiary: {
    subtitle: 'Espace bénéficiaire',
    items: [['#/espace', '🏠', "Vue d'ensemble"], ['#/mes-reservations', '🎟️', 'Mes réservations'], ['#/chatbot', '💬', 'Trouver un repas'], ['#/offres', '🍽️', 'Toutes les offres'], ['#/mon-profil', '👤', 'Mon profil']],
  },
  restaurant: {
    subtitle: 'Espace restaurateur',
    items: [['#/restaurant', '📊', 'Tableau de bord'], ['#/restaurant/publier', '➕', 'Publier un don'], ['#/restaurant/retraits', '🔎', 'Valider un retrait'], ['#/restaurant/registre', '👥', 'Registre bénéficiaires'], ['#/restaurant/recompenses', '🏅', 'Récompenses']],
  },
  admin: {
    subtitle: 'Administration',
    items: [['#/admin', '📊', "Vue d'ensemble"], ['#/admin/validations', '🛡️', 'Validations'], ['#/admin/utilisateurs', '👥', 'Utilisateurs'], ['#/admin/offres', '🍽️', 'Offres'], ['#/admin/sms', '✉️', 'Journal des SMS'], ['#/admin/ia', '🧠', 'IA photo']],
  },
}

// Affiche la page "content" dans l'espace du rôle de l'utilisateur
function space(content, badgeText = null) {
  const menu = SPACE_MENUS[user.role]
  const here = location.hash
  const badgeHtml = badgeText ?? (user.role === 'beneficiary' ? 'Compte validé' : user.role === 'admin' ? 'Accès restreint' : '')
  app.innerHTML = `<div class="space">
    <aside>
      <div class="who"><small class="muted">${menu.subtitle}</small><b>${esc(user.name)}</b>${badgeHtml ? `<span class="badge-ok">${esc(badgeHtml)}</span>` : ''}</div>
      <nav aria-label="${menu.subtitle}">${menu.items.map(([h, i, l]) => `<a href="${h}" class="${here === h ? 'on' : ''}"><span aria-hidden="true">${i}</span>${esc(l)}</a>`).join('')}</nav>
    </aside>
    <main id="page">${content}</main>
  </div>`
}
// Remplace seulement le contenu (sans redessiner la barre latérale)
const page = (html) => { const p = $('#page'); if (p) p.innerHTML = html }
