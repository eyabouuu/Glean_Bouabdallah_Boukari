/* ===== Restaurant : points, niveaux, classement (restaurant-recompenses.html) ===== */
// Les cartes et la carte "Comment gagner" sont dans le HTML. Ici : remplir #level, #log et #board.
async function restoRewards() {
  restoBadge()
  const d = await api.get('/api/restaurant/points')
  showLevel(d.level.cur.name)

  $('#level').innerHTML = `<p class="display sun" style="font-size:3.4rem">${esc(d.level.cur.name)}</p>${progress(d.level.pct, 'sunbar')}
    <p class="muted small">${nf(d.points)} points${d.level.next ? ` · encore ${nf(d.level.next.min - d.points)} pour le niveau ${esc(d.level.next.name)}` : ' · niveau maximum atteint'}</p>
    <div class="row" style="margin-top:12px">${d.levels.map((l, i) => `<span class="pill btn-sm ${i <= d.level.idx ? 'chip-on' : ''}">${esc(l.name)} · ${Number(l.min)}</span>`).join('')}</div>`

  $('#log').innerHTML = d.pointsLog.length ? `<ul class="list">${d.pointsLog.map((l) => `<li class="between"><div><span>${esc(l.a)}</span><p class="faint small" style="margin:2px 0 0">${esc(l.t)}</p></div><b class="ok">+${Number(l.p)}</b></li>`).join('')}</ul>`
    : '<p class="muted">Publiez votre premier don pour gagner vos premiers points.</p>'

  $('#board').innerHTML = d.leaderboard.map((r, i) => `<li class="between" style="${r.name === user.name ? 'color:var(--sun);font-weight:700' : ''}">
      <span><b style="font-family:Fraunces,serif;margin-right:10px">${i + 1}</b>${esc(r.name)}</span><span class="small">${Number(r.meals)} repas</span></li>`).join('')
}
