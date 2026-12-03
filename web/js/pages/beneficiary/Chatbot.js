/* ===== Bénéficiaire : chatbot "Trouver un repas" ===== */
// Recherche par mots-clés sur les vraies offres : on repère les envies dans la phrase
// (végétarien, pain, pizza…) et on garde les offres qui y correspondent, les plus proches d'abord.
const CHAT_KEYWORDS = {
  vegetarien: ['végétarien', 'vegetarien', 'veggie', 'sans viande'],
  pain: ['pain', 'baguette', 'tabouna'],
  pizza: ['pizza'],
  dessert: ['dessert', 'sucré', 'pâtisserie', 'patisserie', 'croissant', 'gâteau', 'bambalouni', 'makroudh'],
  salade: ['salade', 'léger', 'mechouia', 'méchouia'],
  soupe: ['soupe', 'chorba', 'lablabi'],
  viande: ['viande', 'poulet', 'brochette', 'escalope', 'kamounia', 'mloukhia'],
  pates: ['pâtes', 'pates', 'makrouna', 'rechta', 'nwasser', 'nouilles'],
  plat: ['couscous', 'riz', 'plat', 'jelbana', 'loubia', 'ojja', 'kafteji', 'brik'],
}
const CHAT_CHIPS = ['Un repas végétarien', 'Du pain', 'Une pizza', 'Un dessert', 'Une soupe chaude', 'Du couscous']

function chatAnswer(text, offers) {
  const t = text.toLowerCase()
  const tags = Object.keys(CHAT_KEYWORDS).filter((k) => CHAT_KEYWORDS[k].some((w) => t.includes(w)))
  const words = Object.values(CHAT_KEYWORDS).flat().filter((w) => t.includes(w))
  const matches = (o) => tags.every((tg) => o.tags.includes(tg) || CHAT_KEYWORDS[tg].some((w) => `${o.title} ${o.category}`.toLowerCase().includes(w)))
    || words.some((w) => o.title.toLowerCase().includes(w))
  const found = offers.filter((o) => o.qty > 0 && (tags.length === 0 || matches(o))).sort(byDistance).slice(0, 3)
  return {
    text: found.length ? `J'ai trouvé ${found.length} offre(s) disponible(s), de la plus proche à la plus éloignée :`
      : "Je n'ai rien trouvé pour cette demande. Essayez « pain », « pizza », « couscous » ou « végétarien ».",
    offers: found,
  }
}

async function benChatbot() {
  const alive = stillHere()
  const msgs = [{ from: 'bot', text: 'Bonjour. Dites-moi ce que vous cherchez, ou touchez une suggestion.' }]
  let busy = false
  space(loadingBox())
  const offers = await api.get('/api/offers')
  if (!alive()) return

  page(`<h1 class="display title">Trouver un repas</h1>
    <p class="muted">Décrivez votre envie, je filtre les offres encore disponibles.</p>
    ${card('Assistant Glean', `<div class="chat"><div class="msgs" id="msgs" aria-live="polite"></div>
      <div class="row" style="margin-top:10px;flex-wrap:nowrap;overflow-x:auto">${CHAT_CHIPS.map((c) => `<button class="pill btn-sm" data-chip="${esc(c)}" style="white-space:nowrap">${esc(c)}</button>`).join('')}</div>
      <form id="ask"><input id="in" aria-label="Votre message" placeholder="Je cherche un repas végétarien près de moi"><button class="btn btn-sun" aria-label="Envoyer">➤</button></form></div>`, { icon: '🤖' })}`)

  const drawMsgs = () => {
    const box = $('#msgs')
    if (!box) return
    box.innerHTML = msgs.map((m) => `<div class="m ${m.from === 'me' ? 'me' : ''}"><p style="margin:0">${esc(m.text)}</p>
      ${m.offers?.length ? `<div class="grid" style="margin-top:10px;grid-template-columns:repeat(auto-fill,minmax(200px,1fr))">${m.offers.map((o) => offerCard(o, true)).join('')}</div>` : ''}</div>`).join('')
      + (busy ? '<div class="m dots" aria-label="Le chatbot écrit"><i></i><i></i><i></i></div>' : '')
    box.scrollTop = box.scrollHeight
  }
  const ask = (text) => {
    if (!text.trim() || busy) return
    msgs.push({ from: 'me', text })
    $('#in').value = ''
    busy = true
    drawMsgs()
    setTimeout(() => { busy = false; msgs.push({ from: 'bot', ...chatAnswer(text, offers) }); drawMsgs() }, 700)
  }
  $('#ask').onsubmit = (e) => { e.preventDefault(); ask($('#in').value) }
  $$('[data-chip]').forEach((b) => { b.onclick = () => ask(b.dataset.chip) })
  drawMsgs()
}
