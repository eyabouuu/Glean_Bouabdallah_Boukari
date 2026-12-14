/* ===== Restaurant : publier un don, avec l'IA photo (restaurant-publier.html) ===== */
// Le formulaire complet est dans restaurant-publier.html : ce qu'on tape y reste, on ne le redessine jamais.
// Ici : valeurs par défaut, liste des catégories, allergènes / étiquettes, IA photo, envoi, "Mes dons".
// Dès qu'une photo est choisie, le serveur l'analyse (deep learning) :
//   - notre modèle entraîné sur des photos de plats tunisiens (CLIP + transfer learning)
//   - ou CLIP en zero-shot pour les plats hors de notre dataset, et pour vérifier que c'est de la nourriture
// puis il propose titre, catégorie, étiquettes et allergènes probables.
async function restoPublish() {
  restoBadge()
  let allergens = []
  let tags = []
  let photo = null
  let preview = null
  let ai = { status: 'idle' }   // idle | loading | done | error
  let confirmNotFood = false
  let analysisId = 0            // ignore le résultat d'une photo remplacée entre-temps

  // Créneau par défaut : dans 15 min (arrondi au quart d'heure), pendant 1 h
  const pad = (n) => String(n).padStart(2, '0')
  const setDefaultSlot = () => {
    const start = new Date(Math.ceil((Date.now() + 15 * 60000) / 900000) * 900000)
    const end = new Date(start.getTime() + 3600000)
    $('#date').value = `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`
    $('#start').value = `${pad(start.getHours())}:${pad(start.getMinutes())}`
    $('#end').value = `${pad(end.getHours())}:${pad(end.getMinutes())}`
  }
  setDefaultSlot()

  const [categories, mine] = await Promise.all([api.get('/api/offers/categories'), api.get('/api/restaurant/offers')])
  $('#category').innerHTML = categories.filter((c) => c !== 'Tous').map((c) => `<option ${c === 'Plats chauds' ? 'selected' : ''}>${esc(c)}</option>`).join('')

  // --- Allergènes et étiquettes (listes dans js/data/food.js) ---
  const chips = (name, options, value) => options.map((o) =>
    `<button type="button" class="pill btn-sm ${value.includes(o) ? 'chip-on' : ''}" data-${name}="${esc(o)}" aria-pressed="${value.includes(o)}">${esc(o)}</button>`).join('')
  const toggle = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])
  const drawChips = () => {
    $('#allergenChips').innerHTML = chips('allergen', ALLERGENS, allergens)
    $('#tagChips').innerHTML = chips('tag', TAGS, tags)
    $$('[data-allergen]').forEach((b) => { b.onclick = () => { allergens = toggle(allergens, b.dataset.allergen); drawChips() } })
    $$('[data-tag]').forEach((b) => { b.onclick = () => { tags = toggle(tags, b.dataset.tag); drawChips() } })
  }

  // --- Photo + résultat de l'IA ---
  const aiHtml = () => {
    if (ai.status === 'idle') return '<p class="muted">Aucune photo choisie.</p>'
    if (ai.status === 'loading') return '<p><span class="spin"></span> Analyse de la photo par l\'IA…</p>'
    if (ai.status === 'error') return errorBox(ai.error)
    const r = ai.result
    return `<p class="${r.isFood ? 'ok' : 'sun'}" style="font-weight:700;margin-top:0">${r.isFood ? '✅' : '⚠️'} ${esc(r.message)}</p>
      ${r.suggestion ? `<div class="card" style="margin-top:8px"><p class="small" style="margin:0"><span class="muted">Titre :</span> ${esc(r.suggestion.title)} · <span class="muted">Catégorie :</span> ${esc(r.suggestion.category)}</p>
        ${r.suggestion.allergens.length ? `<p class="small" style="margin:4px 0 0"><span class="muted">Allergènes probables :</span> ${esc(r.suggestion.allergens.join(', '))}</p>` : ''}
        <p class="small" style="margin:4px 0 0"><span class="muted">Étiquettes :</span> ${esc(r.suggestion.tags.join(', '))}</p>
        <button type="button" class="btn btn-sun btn-sm" id="apply" style="margin-top:10px">🪄 Appliquer les suggestions</button></div>` : ''}
      ${!r.isFood ? `<label class="check small" style="margin-top:10px"><input type="checkbox" id="confirmFood" ${confirmNotFood ? 'checked' : ''}> Je confirme que cette photo montre bien le repas donné.</label>` : ''}
      <details style="margin-top:10px" class="small"><summary class="muted" style="cursor:pointer">Ce que l'IA a reconnu</summary>
        <ul class="list" style="margin-top:6px">${r.predictions.map((p) => `<li class="row" style="flex-wrap:nowrap;padding:4px 0;border:none">
          <span style="width:140px">${esc(p.label)}</span><span style="flex:1">${progress(p.probability, p.food ? '' : 'sunbar')}</span><span style="width:44px;text-align:right">${Number(p.probability)} %</span></li>`).join('')}</ul>
        <p class="muted">${r.source === 'classifieur'
          ? 'Reconnu par notre modèle entraîné sur des photos de plats tunisiens (CLIP + transfer learning).'
          : 'Reconnu par CLIP en zero-shot (comparaison avec une liste de descriptions de plats).'} Exécuté sur le serveur Glean : la photo n'est envoyée à aucun service externe.</p></details>`
  }
  const emptyDrop = $('#dropzone').innerHTML   // le contenu "📷 Choisir une photo" écrit dans le HTML
  const drawPhoto = () => {
    const drop = $('#dropzone')
    drop.style.padding = preview ? '0' : '20px'
    drop.innerHTML = preview ? `<img src="${preview}" alt="Aperçu de la photo choisie" style="width:100%;height:100%;object-fit:cover">` : emptyDrop
    $('#ai').innerHTML = aiHtml()
    $('#rmPhoto').hidden = !(photo && ai.status !== 'loading')
    const cf = $('#confirmFood'); if (cf) cf.onchange = () => { confirmNotFood = cf.checked }
    const ap = $('#apply')
    if (ap) {
      ap.onclick = () => {
        const s = ai.result.suggestion
        if (!$('#title').value.trim()) $('#title').value = s.title
        $('#category').value = s.category
        tags = [...new Set([...tags, ...s.tags])]
        allergens = [...new Set([...allergens, ...s.allergens])]
        drawChips()
      }
    }
  }
  const pickPhoto = async (file) => {
    if (preview) URL.revokeObjectURL(preview)
    photo = file
    preview = file ? URL.createObjectURL(file) : null
    confirmNotFood = false
    const id = ++analysisId
    if (!file) { ai = { status: 'idle' }; $('#ph').value = ''; drawPhoto(); return }
    if (file.size > 5 * 1024 * 1024) { ai = { status: 'error', error: 'La photo dépasse 5 Mo.' }; drawPhoto(); return }
    ai = { status: 'loading' }
    drawPhoto()
    const form = new FormData()
    form.append('photo', file)
    try {
      const result = await api.post('/api/restaurant/offers/analyze-photo', form)
      if (id === analysisId) { ai = { status: 'done', result }; drawPhoto() }
    } catch (err) {
      if (id === analysisId) { ai = { status: 'error', error: err.message }; drawPhoto() }
    }
  }
  $('#ph').onchange = (e) => pickPhoto(e.target.files[0] || null)
  $('#rmPhoto').onclick = () => pickPhoto(null)

  // --- Mes dons (avec le bouton "Retirer") ---
  const drawMine = () => {
    $('#mine').innerHTML = mine.length ? `<ul class="list">${mine.map((o) => `<li class="between" style="align-items:center">
        <div><a href="offre.html?id=${Number(o.id)}" style="font-weight:700">${esc(o.title)}</a><p class="muted small" style="margin:2px 0 0">${Number(o.qty)}/${Number(o.total)} restants · retrait ${esc(o.slot)}</p></div>
        <div class="row">${badge(o.statusLabel)}${['ouverte', 'ecoulee'].includes(o.status) ? `<button class="btn btn-sm" data-withdraw="${Number(o.id)}">Retirer</button>` : ''}</div></li>`).join('')}</ul>`
      : "<p class=\"muted\">Aucun don publié pour l'instant.</p>"
    $$('[data-withdraw]').forEach((b) => {
      b.onclick = async () => {
        if (!confirm('Retirer ce don ? Les réservations en cours seront annulées et les bénéficiaires prévenus par SMS.')) return
        try {
          await api.patch(`/api/restaurant/offers/${b.dataset.withdraw}/withdraw`)
          await reloadMine()
        } catch (err) { toast(err.message, false) }
      }
    })
  }
  const reloadMine = async () => { mine.splice(0, mine.length, ...(await api.get('/api/restaurant/offers'))); drawMine() }

  // --- Envoi ---
  $('#pub').onsubmit = async (e) => {
    e.preventDefault()
    const f = formData(e.target)
    const s = new Date(`${f.date}T${f.start}`)
    const en = new Date(`${f.date}T${f.end}`)
    if (en <= s) en.setDate(en.getDate() + 1)   // créneau qui passe minuit
    const errs = []
    if (f.title.trim().length < 3) errs.push('Donnez un titre (3 caractères minimum).')
    const portions = Number(f.portions)
    if (!(portions >= 1 && portions <= 500)) errs.push('Nombre de portions entre 1 et 500.')
    if (isNaN(s) || isNaN(en)) errs.push('Indiquez la date et les heures du créneau.')
    else if (en <= new Date()) errs.push('Le créneau de retrait est déjà passé.')
    if (ai.result && !ai.result.isFood && !confirmNotFood) errs.push("L'IA pense que la photo ne montre pas de nourriture : changez de photo ou confirmez qu'elle est correcte.")
    if (errs.length) { $('#err').innerHTML = `<div class="alert ko" role="alert"><ul>${errs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`; return }

    const form = new FormData()
    form.append('title', f.title.trim())
    form.append('description', f.description.trim())
    form.append('category', f.category)
    form.append('portions', String(portions))
    form.append('pickupStart', s.toISOString())
    form.append('pickupEnd', en.toISOString())
    form.append('allergens', JSON.stringify(allergens))
    form.append('tags', JSON.stringify(tags))
    if (photo) form.append('photo', photo)
    $('#err').innerHTML = ''
    $('#go').disabled = true
    $('#go').textContent = 'Publication…'
    try {
      const done = await api.post('/api/restaurant/offers', form)
      $('#done').innerHTML = `<div class="alert ok" role="status"><b>« ${esc(done.offer.title)} » est en ligne. +5 points.</b><br>✉️ ${Number(done.notified)} bénéficiaire(s) proche(s) prévenu(s) par SMS. <a href="offre.html?id=${Number(done.offer.id)}" style="text-decoration:underline">Voir l'offre</a></div>`
      // On vide le formulaire pour le don suivant
      $('#title').value = ''
      $('#description').value = ''
      allergens = []; tags = []
      drawChips()
      await pickPhoto(null)
      setDefaultSlot()
      await reloadMine()
      scrollTo(0, 0)
    } catch (err) {
      $('#err').innerHTML = errorBox(err.message)
    }
    $('#go').disabled = false
    $('#go').textContent = 'Publier le don'
  }

  drawChips()
  drawPhoto()
  drawMine()
}
