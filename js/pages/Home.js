/* ===== Accueil (index.html) ===== */
// Le HTML de la page est dans index.html. Ici : la recherche, les offres du soir et les chiffres d'impact.
async function home() {
  // Recherche : on garde le mot tapé, puis on ouvre la page des offres qui le lira
  $('#s').onsubmit = (e) => {
    e.preventDefault()
    sessionStorage.setItem('glean-search', e.target.q.value)
    location.href = 'offres.html'
  }

  // Vraies offres + vrais chiffres (en parallèle)
  const [offers, impact] = await Promise.all([api.get('/api/offers'), api.get('/api/stats/public').catch(() => null)])
  $('#tonight').innerHTML = offers.length
    ? `<div class="grid">${offers.slice(0, 4).map((o) => offerCard(o)).join('')}</div>`
    : '<p class="muted" style="font-size:1.2rem">Les dons du soir apparaissent ici : les restaurants publient leurs invendus en fin de journée. <a class="sun" href="offres.html">Voir les offres</a></p>'

  if (impact) {
    const stats = [[impact.meals, 'repas donnés'], [impact.people, 'personnes aidées'], [impact.kg, 'kg de nourriture sauvés']]
    $('#impact').innerHTML = stats.map(([n, l]) => `<div><div class="stat" data-n="${Number(n)}">0</div><p class="muted">${l}</p></div>`).join('')
    // Compteurs animés quand ils deviennent visibles à l'écran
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
