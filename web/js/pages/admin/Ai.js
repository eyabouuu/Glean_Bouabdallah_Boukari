/* ===== Admin : l'IA photo (deep learning) ===== */
// Montre comment l'IA reconnaît les plats, et les résultats mesurés du modèle entraîné.
async function adminAi() {
  const alive = stillHere()
  space(loadingBox())
  const d = await api.get('/api/admin/ai')
  if (!alive()) return
  const c = d.classifier
  const m = d.metrics
  const pct1 = (a, b) => `${(b ? (a / b) * 100 : 0).toFixed(1).replace('.', ',')} %`   // 39/43 -> "90,7 %"

  const pipeline = `<div class="cols-3" style="text-align:center;gap:10px">
      ${[['📷', 'Photo du restaurant', 'nettoyée par sharp : bon sens, 1600 px max, métadonnées GPS supprimées'],
        ['🧠', 'CLIP (figé)', `réseau de neurones pré-entraîné (Vision Transformer) : photo → vecteur de 512 nombres (embedding)`],
        ['🎯', 'Deux lectures', `notre classifieur entraîné (${c ? c.classes.length : 0} plats tunisiens) + CLIP zero-shot (${d.clip.zeroShotDishes} plats, ${d.clip.notFood} « pas de la nourriture »)`]]
        .map(([i, t, x]) => `<div class="kpi"><div style="font-size:1.8rem">${i}</div><b>${t}</b><p class="muted small">${esc(x)}</p></div>`).join('')}
    </div>`

  space(`<h1 class="display title">IA photo</h1>
    <p class="muted">Reconnaissance des plats par deep learning, exécutée sur le serveur Glean (sans service externe).</p>
    ${card('Comment ça marche', pipeline, { icon: '🔬' })}
    ${!c ? card('Modèle entraîné', "<p class=\"muted\">Aucun modèle entraîné : seul CLIP en zero-shot est utilisé. Lancez <code>npm run ml:all</code> dans le dossier backend.</p>", { icon: '🎓' }) : `
    <div class="cols-4" style="margin-top:16px">
      ${m ? kpi('🎯', 'Précision (test)', pct1(m.test.correct, m.test.total), `${m.test.correct}/${m.test.total} photos jamais vues`, true) : kpi('🎯', 'Précision (test)', '—', 'lancez npm run ml:evaluate')}
      ${m ? kpi('🔁', 'Validation croisée', `${String(m.crossValidation.mean).replace('.', ',')} %`, `± ${String(m.crossValidation.sd).replace('.', ',')} sur ${m.crossValidation.folds} parts`) : kpi('🔁', 'Validation croisée', '—')}
      ${m ? kpi('🆚', 'CLIP seul (sans entraînement)', pct1(m.zeroShot.correct, m.zeroShot.total), `gain de l'entraînement : +${m.test.correct - m.zeroShot.correct} photos`) : kpi('🆚', 'CLIP seul', '—')}
      ${kpi('🧮', 'Paramètres appris', c.parameters, `${c.examples} exemples d'entraînement`)}
    </div>
    <div class="cols-2" style="margin-top:16px">
      ${card('Le modèle entraîné', `<ul class="list small">
          <li class="between"><span class="muted">Type</span><span>Régression softmax sur embeddings CLIP (transfer learning)</span></li>
          <li class="between"><span class="muted">Modèle CLIP (figé)</span><span>${esc(d.clip.model)}</span></li>
          <li class="between"><span class="muted">Entraîné sur</span><span>${c.trainedOn === 'all' ? 'toutes les photos (modèle final)' : 'photos d’entraînement'}</span></li>
          <li class="between"><span class="muted">Date</span><span>${fmtDateTime(c.trainedAt)}</span></li>
          <li class="between"><span class="muted">Epochs</span><span>${Number(c.hyperparameters.epochs)}</span></li>
          <li class="between"><span class="muted">Taux d'apprentissage</span><span>${Number(c.hyperparameters.learningRate)}</span></li>
          <li class="between"><span class="muted">Régularisation L2</span><span>${Number(c.hyperparameters.l2)}</span></li></ul>
        <p class="muted small">Plats appris : ${c.classes.map((x) => `<span class="pill btn-sm" style="margin:3px 2px;display:inline-block">${esc(x.name)}</span>`).join('')}</p>`, { icon: '🎓' })}
      ${card('Précision par plat (photos de test)', m ? m.perClass.map((p) => `<div style="margin-top:8px"><div class="between small"><span>${esc(p.name)}</span><span>${p.correct}/${p.total}</span></div>${progress(pctOf(p.correct, p.total), p.correct < p.total ? 'sunbar' : '')}</div>`).join('')
        : '<p class="muted">Lancez <code>npm run ml:evaluate</code> pour mesurer la précision.</p>', { icon: '📊' })}
    </div>
    ${m ? card('Erreurs sur les photos de test (ce que le modèle confond)', m.errors.length ? `<ul class="list small">${m.errors.map((e) => `<li class="between"><span>${esc(e.truth)} → pris pour <b>${esc(e.guess)}</b></span><span class="muted">${Number(e.prob)} %</span></li>`).join('')}</ul>`
      : '<p class="ok">Aucune erreur sur le test.</p>', { icon: '🔍', action: `<span class="faint small">évalué le ${fmtDateTime(m.evaluatedAt)}</span>` }) : ''}`}`)
}
