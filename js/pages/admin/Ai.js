/* ===== Admin : intelligence artificielle (admin-ia.html) ===== */
// Les titres des 3 parties sont dans admin-ia.html. Ici : remplir #photoAi (IA photo),
// #chatAi (assistant des bénéficiaires) et #forecastAi (prévision du surplus) avec les résultats mesurés.
async function adminAi() {
  const [d, ch, fc] = await Promise.all([api.get('/api/admin/ai'), api.get('/api/admin/chat'), api.get('/api/admin/forecast')])
  const c = d.classifier
  const m = d.metrics
  const pct1 = (a, b) => `${(b ? (a / b) * 100 : 0).toFixed(1).replace('.', ',')} %`   // 39/43 -> "90,7 %"

  $('#photoAi').innerHTML = `${!c ? card('Modèle entraîné', "<p class=\"muted\">Aucun modèle entraîné : seul CLIP en zero-shot est utilisé. Lancez <code>npm run ml:all</code> dans le dossier backend.</p>", { icon: '🎓' }) : `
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
      : '<p class="ok">Aucune erreur sur le test.</p>', { icon: '🔍', action: `<span class="faint small">évalué le ${fmtDateTime(m.evaluatedAt)}</span>` }) : ''}`}`
  $('#chatAi').innerHTML = chatSection(ch)
  $('#forecastAi').innerHTML = forecastSection(fc)
  wireChatLabels()
}

/* ----- Prévision du surplus des restaurants ----- */
// Lissage exponentiel + effet du jour de la semaine ; le ML (régression ridge) ne prend le relais
// que s'il y a assez de données ET qu'il se trompe moins (mesuré sur les jours les plus récents).
function forecastSection(fc) {
  const ready = fc.restaurants.filter((r) => r.ready)
  const cell = (x) => `<td style="text-align:center">${x}</td>`
  const rows = fc.restaurants.map((r) => `<tr><td>${esc(r.name)}</td>${cell(`${nf(r.daysAvailable)} j`)}
      ${cell(r.ready ? (r.method === 'ml' ? 'ML' : 'lissage') : '<span class="muted">pas assez de données</span>')}
      ${cell(r.ready ? `${nf(r.value)} (${nf(r.low)}–${nf(r.high)})` : '—')}
      ${cell(r.ready ? nf(r.mae) : '—')}${cell(r.ready ? nf(r.naiveMae) : '—')}</tr>`).join('')
  const table = `<table class="small" style="width:100%"><thead><tr><th style="text-align:left">Restaurant</th><th>Historique</th><th>Méthode</th><th>Demain (fourchette 80 %)</th><th>Erreur moyenne</th><th>Méthode naïve</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="6" class="muted">Aucun restaurant.</td></tr>'}</tbody></table>
      <p class="muted small" style="margin-top:10px">Erreur moyenne : écart moyen, en portions, entre la prévision et ce qui a vraiment été publié, en rejouant chaque jour passé. Méthode naïve : « demain = le même jour la semaine dernière ».</p>`
  return `<div class="cols-3" style="margin-top:16px">
      ${kpi('🗓️', 'Restaurants prévus', `${ready.length} / ${fc.restaurants.length}`, `il faut ${fc.minDays} jours d'historique`, true)}
      ${kpi('📉', 'Méthode utilisée', fc.ml.active ? 'Lissage + ML' : 'Lissage', 'exponentiel, par jour de la semaine')}
      ${kpi('🤖', 'Modèle ML (régression)', fc.ml.active ? 'Actif' : 'En attente', esc(fc.ml.reason))}
    </div>
    ${card('Par restaurant', table, { icon: '📈' })}`
}

/* ----- Assistant des bénéficiaires (chatbot) ----- */
const pctF = (v) => `${(v * 100).toFixed(1).replace('.', ',')} %`

function chatSection(ch) {
  const m = ch.metrics
  if (!m) return card('Modèle', '<p class="muted">Pas encore entraîné : lancez <code>npm run chat:train</code> dans le dossier backend.</p>', { icon: '🎓' })
  const best = m.comparison['e5+tfidf']
  const compare = `<table class="small" style="width:100%"><thead><tr><th style="text-align:left">Modèle</th><th>Test 80/20</th><th>Validation croisée</th><th>F1 macro</th></tr></thead><tbody>
      ${[['tfidf', 'TF-IDF seul (orthographe)'], ['e5', 'e5 seul (sens)'], ['e5+tfidf', 'e5 + TF-IDF (retenu)']].map(([k, label]) => `<tr><td>${k === 'e5+tfidf' ? '<b>' + label + '</b>' : label}</td>
        <td style="text-align:center">${pctF(m.comparison[k].test.accuracy)}</td><td style="text-align:center">${pctF(m.comparison[k].cv.accuracy)}</td><td style="text-align:center">${pctF(m.comparison[k].cv.macroF1)}</td></tr>`).join('')}
    </tbody></table>`
  const thresholds = `<ul class="list small">${m.thresholds.map((t) => `<li class="between"><span>confiance ≥ ${Math.round(t.threshold * 100)} %${t.threshold === m.threshold ? ' <b>(retenu)</b>' : ''}</span><span>répond à ${pctF(t.coverage)} · juste à ${pctF(t.accuracy)}</span></li>`).join('')}</ul>`
  const perIntent = best.test.perClass.map((c) => `<div style="margin-top:8px"><div class="between small"><span>${esc(c.id)}</span><span>F1 ${pctF(c.f1)}</span></div>${progress(c.f1 * 100, c.f1 < 0.8 ? 'sunbar' : '')}</div>`).join('')
  const opts = (sel) => ch.intents.map((i) => `<option value="${esc(i.id)}" ${i.id === sel ? 'selected' : ''}>${esc(i.label)}</option>`).join('')
  const logs = ch.logs.length ? `<ul class="list small">${ch.logs.map((l) => `<li class="between" style="gap:10px">
      <span dir="auto" style="flex:1"><b>${esc(l.message)}</b><br><span class="muted">compris : ${esc(l.intent || '—')}${l.confidence != null ? ` (${Math.round(l.confidence * 100)} %)` : ''} · ${esc(l.handled_as)}</span></span>
      <select data-log="${l.id}" aria-label="Bonne intention"><option value="">${l.corrected_intent ? '' : 'Corriger…'}</option>${opts(l.corrected_intent)}</select></li>`).join('')}</ul>`
    : '<p class="muted">Aucun message pour le moment.</p>'
  return `<div class="cols-4" style="margin-top:16px">
      ${kpi('🔁', 'Validation croisée', pctF(best.cv.accuracy), `5 parts · F1 macro ${pctF(best.cv.macroF1)}`, true)}
      ${kpi('🎯', 'Quand il est sûr', pctF(m.thresholds.find((t) => t.threshold === m.threshold).accuracy), `de bonnes réponses (${pctF(m.thresholds.find((t) => t.threshold === m.threshold).coverage)} des messages)`)}
      ${kpi('❓', 'FAQ', pctF(m.faq.leaveOneOutAccuracy), `${m.faq.entries} réponses, ${m.faq.questions} formulations`)}
      ${kpi('🧮', 'Paramètres appris', nf(m.parameters), `${m.examples} exemples (${m.fromAdmin} corrigés par l'admin)`)}
    </div>
    <div class="cols-2" style="margin-top:16px">
      ${card('Comparaison des modèles', compare + '<p class="muted small" style="margin-top:8px">Le sens (e5) et l\'orthographe (TF-IDF) se complètent : l\'assemblage est le meilleur.</p>', { icon: '🆚' })}
      ${card('Seuil de confiance', thresholds, { icon: '🎚️' })}
    </div>
    <div class="cols-2" style="margin-top:16px">
      ${card('F1 par intention (test)', perIntent, { icon: '📊' })}
      ${card(`Messages réels (${ch.stats.total}, dont ${ch.stats.unclear} pas compris)`, logs
        + '<p class="muted small" style="margin-top:8px">Corrigez les messages mal compris, puis lancez <code>npm run chat:train</code> : ils rejoignent les exemples (apprentissage actif).</p>', { icon: '🧑‍🏫' })}
    </div>`
}

function wireChatLabels() {
  $$('[data-log]').forEach((sel) => {
    sel.onchange = async () => {
      if (!sel.value) return
      try {
        await api.patch(`/api/admin/chat/logs/${sel.dataset.log}`, { intent: sel.value })
        toast('Correction enregistrée')
      } catch (err) {
        toast(err.message, false)
      }
    }
  })
}
