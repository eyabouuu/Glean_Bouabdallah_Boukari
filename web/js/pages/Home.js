/* ===== Accueil ===== */
async function home() {
  const alive = stillHere()
  const steps = [['1. Une offre est publiée', 'Les bénéficiaires les plus proches reçoivent un SMS, un par repas disponible.'],
    ['2. Vous répondez OUI', 'Pas de compte, pas de smartphone : un téléphone basique suffit.'],
    ['3. Votre code arrive', 'Sans réponse en 30 minutes, le repas passe au bénéficiaire suivant.']]
  app.innerHTML = `<section class="hero" style="background-image:linear-gradient(rgba(14,28,21,.6),rgba(14,28,21,.85)),url(${IMG.hero});background-size:cover;background-position:center;color:#f5efe3">
      <h1 class="display">Les restes d’aujourd’hui sont le repas de quelqu’un.</h1>
      <form class="search" id="s"><input aria-label="Que cherchez-vous ?" name="q" placeholder="Un plat, un restaurant… (pizza, pain, couscous)"><button class="btn btn-sun">Voir les offres</button></form>
      <p style="opacity:.8;margin-top:14px">Don 100 % gratuit pour les personnes en difficulté.</p></section>
    <section class="band"><div style="max-width:1100px;margin:0 auto"><h2 class="display" style="font-size:clamp(2.4rem,6vw,4.5rem)">Un SMS suffit.</h2>
      <div class="steps">${steps.map(([t, d]) => `<div><h3 style="font-size:1.5rem">${t}</h3><p class="muted">${d}</p></div>`).join('')}</div></div></section>
    <section class="wrap" style="padding-top:80px"><h2 class="display" style="font-size:clamp(2rem,5vw,3.5rem);margin-bottom:24px">Ce soir, près de chez vous</h2>
      <div id="tonight">${loadingBox()}</div></section>
    <section style="max-width:1100px;margin:0 auto;padding:20px 24px 90px" class="steps" id="impact"></section>
    <section class="final"><h2 class="display" style="font-size:clamp(2.2rem,6vw,4.5rem);max-width:16ch;margin:0 auto">Un restaurant, une boulangerie, une pâtisserie ?</h2>
      <p style="opacity:.7;margin:14px 0 28px">Publiez vos invendus en une photo : notre IA reconnaît le plat. Gagnez des points et des niveaux.</p>
      <a class="btn" style="background:var(--forest);color:var(--ivory);padding:16px 34px;font-weight:700" href="#/inscription">Devenir restaurant partenaire</a></section>`
  $('#s').onsubmit = (e) => { e.preventDefault(); sessionStorage.setItem('glean-search', e.target.q.value); location.hash = '#/offres' }

  // Vraies offres + vrais chiffres (en parallèle)
  const [offers, impact] = await Promise.all([api.get('/api/offers'), api.get('/api/stats/public').catch(() => null)])
  if (!alive()) return
  $('#tonight').innerHTML = offers.length
    ? `<div class="grid">${offers.slice(0, 4).map((o) => offerCard(o)).join('')}</div>`
    : `<p class="muted" style="font-size:1.2rem">Les dons du soir apparaissent ici : les restaurants publient leurs invendus en fin de journée. <a class="sun" href="#/offres">Voir les offres</a></p>`
  if (impact) {
    const stats = [[impact.meals, 'repas donnés'], [impact.people, 'personnes aidées'], [impact.kg, 'kg de nourriture sauvés']]
    $('#impact').innerHTML = stats.map(([n, l]) => `<div><div class="stat" data-n="${Number(n)}">0</div><p class="muted">${l}</p></div>`).join('')
    // compteurs animés quand ils deviennent visibles
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return
      io.unobserve(e.target)
      const to = +e.target.dataset.n
      const t0 = performance.now()
      const tick = (t) => { const k = Math.min(1, (t - t0) / 1800); e.target.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))).toLocaleString('fr-FR'); if (k < 1) requestAnimationFrame(tick) }
      requestAnimationFrame(tick)
    }), { threshold: 0.5 })
    $$('.stat').forEach((el) => io.observe(el))
  }
}
