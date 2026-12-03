/* ===== Liste des offres du jour ===== */
async function offersPage() {
  const alive = stillHere()
  const f = { cat: 'Tous', q: sessionStorage.getItem('glean-search') || '', sort: 'distance', noGluten: false }
  sessionStorage.removeItem('glean-search')
  app.innerHTML = `<main class="wrap"><h1 class="display" style="font-size:clamp(2.8rem,8vw,5rem)">Offres du jour</h1>
    <p class="muted" style="max-width:36rem;font-size:1.1rem">Repas gratuits à récupérer ce soir près de chez vous. Tout le monde peut consulter, réclamer demande un compte bénéficiaire validé.</p>
    <div class="card" style="margin-top:32px"><div class="row">
      <input id="q" aria-label="Rechercher" placeholder="Rechercher un plat ou un restaurant" style="flex:1;min-width:220px" value="${esc(f.q)}">
      <select id="sort" aria-label="Trier"><option value="distance">Plus proches d’abord</option><option value="qty">Plus de repas d’abord</option></select>
      <label class="row" style="gap:6px"><input type="checkbox" id="ng"> Sans gluten</label></div>
      <div id="cats" class="row" style="margin-top:12px"></div></div>
    <div id="res">${loadingBox()}</div></main>`

  const [offers, categories] = await Promise.all([api.get('/api/offers'), api.get('/api/offers/categories')])
  if (!alive()) return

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
