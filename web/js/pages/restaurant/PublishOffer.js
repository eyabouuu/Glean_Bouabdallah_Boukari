/* ===== Restaurant : publier un don (avec l'IA photo) ===== */
// Dès qu'une photo est choisie, le serveur l'analyse (deep learning) :
//   - notre modèle entraîné sur des photos de plats tunisiens (CLIP + transfer learning)
//   - ou CLIP en zero-shot pour les plats hors de notre dataset, et pour vérifier que c'est de la nourriture
// puis il propose titre, catégorie, étiquettes et allergènes probables.
async function restoPublish() {
  const alive = stillHere()
  const pad = (n) => String(n).padStart(2, '0')
  const start = new Date(Math.ceil((Date.now() + 15 * 60000) / 900000) * 900000)
  const end = new Date(start.getTime() + 3600000)
  const f = {
    title: '', description: '', category: 'Plats chauds', portions: 5,
    date: `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`,
    start: `${pad(start.getHours())}:${pad(start.getMinutes())}`, end: `${pad(end.getHours())}:${pad(end.getMinutes())}`,
  }
  let allergens = []
  let tags = []
  let photo = null
  let preview = null
  let ai = { status: 'idle' }   // idle | loading | done | error
  let confirmNotFood = false
  let analysisId = 0            // ignore le résultat d'une photo remplacée entre-temps
  let done = null

  restoSpace(loadingBox())
  const [categories, mine] = await Promise.all([api.get('/api/offers/categories'), api.get('/api/restaurant/offers')])
  if (!alive()) return

  const chips = (name, options, value) => `<div class="row" role="group" aria-label="${name}">${options.map((o) =>
    `<button type="button" class="pill btn-sm ${value.includes(o) ? 'chip-on' : ''}" data-${name}="${esc(o)}" aria-pressed="${value.includes(o)}">${esc(o)}</button>`).join('')}</div>`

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

  const draw = () => {
    restoSpace(`<h1 class="display title">Publier un don</h1>
      <p class="muted">Dès la publication, les bénéficiaires proches reçoivent un SMS. Premier qui répond OUI, premier servi.</p>
      ${done ? `<div class="alert ok" role="status"><b>« ${esc(done.offer.title)} » est en ligne. +5 points.</b><br>✉️ ${Number(done.notified)} bénéficiaire(s) proche(s) prévenu(s) par SMS. <a href="#/offres/${Number(done.offer.id)}" style="text-decoration:underline">Voir l'offre</a></div>` : ''}
      <form id="pub" novalidate>
        ${card('Photo du don', `<p class="muted small" style="margin-top:0">Commencez par la photo : l'IA la reconnaît et peut remplir le formulaire pour vous. Facultatif.</p>
          <div class="row" style="align-items:flex-start;flex-wrap:wrap;gap:18px">
            <label class="drop" for="ph" style="width:180px;height:180px;padding:${preview ? 0 : 20}px">${preview ? `<img src="${preview}" alt="Aperçu de la photo choisie" style="width:100%;height:100%;object-fit:cover">` : '<span style="font-size:1.6rem">📷</span><span class="small">Choisir une photo<br><span class="faint">JPG, PNG ou WEBP, 5 Mo max</span></span>'}</label>
            <input id="ph" type="file" accept="image/jpeg,image/png,image/webp" class="sr-only">
            <div style="flex:1;min-width:240px" aria-live="polite">${aiHtml()}
              ${photo && ai.status !== 'loading' ? '<button type="button" class="btn btn-sm" id="rmPhoto" style="margin-top:10px">Retirer la photo</button>' : ''}</div>
          </div>`, { icon: '✨' })}
        ${card('Le repas', `<div class="form-grid">
          <div class="field full"><label for="title">Titre</label><input id="title" name="title" maxlength="120" placeholder="Pizzas margherita et 4 fromages" value="${esc(f.title)}"></div>
          <div class="field full"><label for="description">Description (facultatif)</label><textarea id="description" name="description" rows="2" placeholder="Cuites ce soir, encore chaudes à la fermeture.">${esc(f.description)}</textarea></div>
          <div class="field"><label for="category">Catégorie</label><select id="category" name="category">${categories.filter((c) => c !== 'Tous').map((c) => `<option ${c === f.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
          <div class="field"><label for="portions">Nombre de portions</label><input id="portions" name="portions" type="number" min="1" max="500" value="${Number(f.portions)}"></div></div>`)}
        ${card('Créneau de retrait', `<div class="form-grid">
          <div class="field"><label for="date">Date</label><input id="date" name="date" type="date" value="${f.date}"></div>
          <div class="field"><label for="start">De</label><input id="start" name="start" type="time" value="${f.start}"></div>
          <div class="field"><label for="end">À</label><input id="end" name="end" type="time" value="${f.end}"></div></div>`)}
        ${card('Allergènes et étiquettes', `<p class="muted small" style="margin-top:0">Allergènes présents</p>${chips('allergen', ALLERGENS, allergens)}
          <p class="muted small">Étiquettes (aident le chatbot à trouver votre offre)</p>${chips('tag', TAGS, tags)}`)}
        <div id="err"></div>
        <button class="btn btn-sun" id="go" style="margin-top:16px;padding:14px 30px">Publier le don</button>
      </form>
      ${card('Mes dons', mine.length ? `<ul class="list">${mine.map((o) => `<li class="between" style="align-items:center">
          <div><a href="#/offres/${Number(o.id)}" style="font-weight:700">${esc(o.title)}</a><p class="muted small" style="margin:2px 0 0">${Number(o.qty)}/${Number(o.total)} restants · retrait ${esc(o.slot)}</p></div>
          <div class="row">${badge(o.statusLabel)}${['ouverte', 'ecoulee'].includes(o.status) ? `<button class="btn btn-sm" data-withdraw="${Number(o.id)}">Retirer</button>` : ''}</div></li>`).join('')}</ul>`
        : "<p class=\"muted\">Aucun don publié pour l'instant.</p>", { icon: '📦' })}`)
    bind()
  }

  // On garde ce qui est tapé dans le formulaire avant de redessiner la page
  const keepForm = () => { const form = $('#pub'); if (form) Object.assign(f, formData(form)) }

  const pickPhoto = async (file) => {
    keepForm()
    if (preview) URL.revokeObjectURL(preview)
    photo = file
    preview = file ? URL.createObjectURL(file) : null
    confirmNotFood = false
    const id = ++analysisId
    if (!file) { ai = { status: 'idle' }; draw(); return }
    if (file.size > 5 * 1024 * 1024) { ai = { status: 'error', error: 'La photo dépasse 5 Mo.' }; draw(); return }
    ai = { status: 'loading' }
    draw()
    const form = new FormData()
    form.append('photo', file)
    try {
      const result = await api.post('/api/restaurant/offers/analyze-photo', form)
      if (id === analysisId && alive()) { ai = { status: 'done', result }; keepForm(); draw() }
    } catch (err) {
      if (id === analysisId && alive()) { ai = { status: 'error', error: err.message }; keepForm(); draw() }
    }
  }

  const bind = () => {
    $('#ph').onchange = (e) => pickPhoto(e.target.files[0] || null)
    const rm = $('#rmPhoto'); if (rm) rm.onclick = () => pickPhoto(null)
    const cf = $('#confirmFood'); if (cf) cf.onchange = () => { confirmNotFood = cf.checked }
    const ap = $('#apply')
    if (ap) {
      ap.onclick = () => {
        keepForm()
        const s = ai.result.suggestion
        if (!f.title.trim()) f.title = s.title
        f.category = s.category
        tags = [...new Set([...tags, ...s.tags])]
        allergens = [...new Set([...allergens, ...s.allergens])]
        draw()
      }
    }
    $$('[data-allergen]').forEach((b) => { b.onclick = () => { keepForm(); const v = b.dataset.allergen; allergens = allergens.includes(v) ? allergens.filter((x) => x !== v) : [...allergens, v]; draw() } })
    $$('[data-tag]').forEach((b) => { b.onclick = () => { keepForm(); const v = b.dataset.tag; tags = tags.includes(v) ? tags.filter((x) => x !== v) : [...tags, v]; draw() } })
    $$('[data-withdraw]').forEach((b) => {
      b.onclick = async () => {
        if (!confirm('Retirer ce don ? Les réservations en cours seront annulées et les bénéficiaires prévenus par SMS.')) return
        try {
          await api.patch(`/api/restaurant/offers/${b.dataset.withdraw}/withdraw`)
          keepForm()
          mine.splice(0, mine.length, ...(await api.get('/api/restaurant/offers')))
          draw()
        } catch (err) { toast(err.message, false) }
      }
    })
    $('#pub').onsubmit = submit
  }

  const submit = async (e) => {
    e.preventDefault()
    keepForm()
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
    $('#go').disabled = true
    $('#go').textContent = 'Publication…'
    try {
      done = await api.post('/api/restaurant/offers', form)
      Object.assign(f, { title: '', description: '' })
      allergens = []; tags = []
      if (preview) URL.revokeObjectURL(preview)
      photo = null; preview = null; ai = { status: 'idle' }; confirmNotFood = false
      mine.splice(0, mine.length, ...(await api.get('/api/restaurant/offers')))
      if (alive()) { draw(); scrollTo(0, 0) }
    } catch (err) {
      $('#err').innerHTML = errorBox(err.message)
      $('#go').disabled = false
      $('#go').textContent = 'Publier le don'
    }
  }

  draw()
}
