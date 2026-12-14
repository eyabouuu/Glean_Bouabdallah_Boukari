/* ===== Restaurant : outils communs aux pages de l'espace restaurateur ===== */
// Chargé par restaurant.html, restaurant-publier.html, restaurant-retraits.html,
// restaurant-registre.html et restaurant-recompenses.html.

// --- Badge "Niveau Or" dans la barre latérale ---
// Le niveau vient de /api/restaurant/stats. On le garde dans sessionStorage
// pour l'afficher tout de suite sur les autres pages, sans redemander au serveur.
const levelKey = () => `glean-level-${user.id ?? user.name}`
function showLevel(name) {
  try { sessionStorage.setItem(levelKey(), name) } catch (e) {}
  fillWho(`Niveau ${name}`)
}
function restoBadge() {
  let saved = null
  try { saved = sessionStorage.getItem(levelKey()) } catch (e) {}
  if (saved) { fillWho(`Niveau ${saved}`); return }
  // Pas encore connu (on arrive directement sur une page) : on le demande, sans bloquer la page
  api.get('/api/restaurant/stats').then((s) => showLevel(s.level.cur.name)).catch(() => {})
}

// --- Formulaire "Valider un retrait" ---
// Le formulaire (#pickup, #code, #pickupMsg) est écrit dans le HTML du tableau de bord et de la page Retraits.
// onDone : ce qu'il faut recharger après un retrait réussi (les chiffres, la liste…).
function bindPickupForm(onDone) {
  $('#pickup').onsubmit = async (e) => {
    e.preventDefault()
    const code = $('#code').value.trim()
    if (!code) return
    try {
      const r = await api.post('/api/restaurant/pickups/verify', { code })
      $('#code').value = ''
      if (onDone) await onDone()
      $('#pickupMsg').innerHTML = okBox(`${r.code} validé : ${r.who} récupère « ${r.offer} ». +10 points.`)
    } catch (err) {
      $('#pickupMsg').innerHTML = errorBox(err.message)
    }
  }
}

// --- Carte "Prévision pour demain" ---
// Surplus prévu (en portions), avec fourchette et erreur mesurée.
// Calcul côté serveur (services/forecast.js) : lissage + jour de la semaine, ou ML s'il fait mieux.
function forecastCard(f) {
  const dish = f.topDish ? `<br>Plat le plus souvent en trop : <b>${esc(f.topDish.title)}</b> (${nf(f.topDish.portions)} portions en 60 jours)` : ''
  const body = f.ready
    ? `<div class="v">${nf(f.value)} <span style="font-size:1rem">portions</span></div>
       <div class="h">en surplus prévues ${esc(f.tomorrow)} (entre ${nf(f.low)} et ${nf(f.high)}).
         Méthode : ${f.method === 'ml' ? 'modèle ML' : 'lissage + jour de la semaine'} · erreur moyenne ${nf(f.mae)} portion(s), contre ${nf(f.naiveMae)} pour une méthode naïve.${dish}</div>`
    : `<div class="v">—</div>
       <div class="h">Pas encore assez d'historique pour prévoir : ${nf(f.daysAvailable)} jour(s) sur ${nf(f.daysNeeded)}.
         Continuez à publier vos surplus, la prévision apparaîtra après 2 semaines.${dish}</div>`
  return `<div class="kpi" style="background:var(--ivory);color:var(--forest)"><div class="top"><span>Prévision pour demain</span><span class="ico">📈</span></div>${body}</div>`
}
