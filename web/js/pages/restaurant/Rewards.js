/* ===== Restaurant : points, niveaux, classement ===== */
async function restoRewards() {
  const alive = stillHere()
  restoSpace(loadingBox())
  const d = await api.get('/api/restaurant/points')
  if (!alive()) return
  restoLevel = d.level.cur.name
  const rules = [['Publier un don', 5], ['Chaque repas retiré', 10], ['Don entièrement écoulé', 20]]

  restoSpace(`<h1 class="display title">Récompenses</h1>
    <p class="muted">Chaque repas sauvé vous fait gagner des points et monter de niveau.</p>
    <div class="cols-2" style="margin-top:16px">
      ${card('Mon niveau', `<p class="display sun" style="font-size:3.4rem">${esc(d.level.cur.name)}</p>${progress(d.level.pct, 'sunbar')}
        <p class="muted small">${nf(d.points)} points${d.level.next ? ` · encore ${nf(d.level.next.min - d.points)} pour le niveau ${esc(d.level.next.name)}` : ' · niveau maximum atteint'}</p>
        <div class="row" style="margin-top:12px">${d.levels.map((l, i) => `<span class="pill btn-sm ${i <= d.level.idx ? 'chip-on' : ''}">${esc(l.name)} · ${Number(l.min)}</span>`).join('')}</div>`, { icon: '🏅' })}
      ${card('Comment gagner', `<ul class="list">${rules.map(([l, p]) => `<li class="between"><span>${l}</span><b class="sun">+${p}</b></li>`).join('')}</ul>`, { icon: '✨' })}
    </div>
    <div class="cols-2" style="margin-top:16px">
      ${card('Historique', d.pointsLog.length ? `<ul class="list">${d.pointsLog.map((l) => `<li class="between"><div><span>${esc(l.a)}</span><p class="faint small" style="margin:2px 0 0">${esc(l.t)}</p></div><b class="ok">+${Number(l.p)}</b></li>`).join('')}</ul>`
        : '<p class="muted">Publiez votre premier don pour gagner vos premiers points.</p>', { icon: '🕘' })}
      ${card('Classement des commerces', `<ol class="list">${d.leaderboard.map((r, i) => `<li class="between" style="${r.name === user.name ? 'color:var(--sun);font-weight:700' : ''}">
          <span><b style="font-family:Fraunces,serif;margin-right:10px">${i + 1}</b>${esc(r.name)}</span><span class="small">${Number(r.meals)} repas</span></li>`).join('')}</ol>`, { icon: '🏆' })}
    </div>`)
}
