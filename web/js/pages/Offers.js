/* ===== Liste des offres du jour (offres.html) ===== */
// Le HTML (titre, filtres) est dans offres.html. Ici : charger les offres, filtrer, trier, afficher.
async function offersPage() {
  // Filtres. Le mot tapé sur l'accueil arrive par le sessionStorage.
  const f = { cat: 'Tous', q: sessionStorage.getItem('glean-search') || '', sort: 'distance', noGluten: false }
  sessionStorage.removeItem('glean-search')
  $('#q').value = f.q

  const [offers, categories] = await Promise.all([api.get('/api/offers'), api.get('/api/offers/categories')])

  const draw = () => {
    const list = offers
      .filter((o) => (f.cat === 'Tous' || o.category === f.cat) && `${o.title} ${o.restaurant}`.toLowerCase().includes(f.q.toLowerCase()) && (!f.noGluten || !o.allergens.includes('gluten')))
      .sort((a, b) => (f.sort === 'distance' ? byDistance(a, b) : b.qty - a.qty))
    $('#res').innerHTML = `<p class="muted" style="margin-top:20px" aria-live="polite"><b class="sun">${list.length}</b> offre(s), <b class="sun">${list.reduce((s, o) => s + o.qty, 0)}</b> repas disponibles</p>
      ${list.length ? `<div class="grid" style="margin-top:16px">${list.map((o) => offerCard(o)).join('')}</div>`
        : `<p style="font-size:1.2rem" class="muted">${offers.length ? 'Aucune offre ne correspond. Essayez une autre catégorie ou retirez un filtre.' : "Aucune offre pour l'instant. Les restaurants publient leurs dons en fin de journée : revenez ce soir."}</p>`}`
    $('#cats').innerHTML = categories.map((c) => `<button class="pill" data-c="${esc(c)}" aria-pressed="${f.cat === c}">${esc(c)}</button>`).join('')
    $$('[data-c]').forEach((b) => { b.onclick = () => { f.cat = b.dataset.c; draw() } })
  }
  $('#q').oninput = (e) => { f.q = e.target.value; draw() }
  $('#sort').onchange = (e) => { f.sort = e.target.value; draw() }
  $('#ng').onchange = (e) => { f.noGluten = e.target.checked; draw() }
  draw()
}
