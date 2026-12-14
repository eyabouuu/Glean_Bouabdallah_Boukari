/* ===== Bénéficiaire : l'assistant Glean (assistant.html) ===== */
// La carte du chat, les questions toutes prêtes et le formulaire sont dans assistant.html.
// Le message est envoyé au serveur (POST /api/me/chat). Là-bas, notre modèle entraîné
// (e5 + TF-IDF + softmax) trouve l'intention, puis le serveur agit sur les vraies données :
// offres proches, codes de retrait, annulation, repas restants, FAQ.
// La réponse peut contenir des offres (affichées en cartes) et des boutons.
// 🎤 Message vocal : enregistré dans le navigateur, transcrit sur le serveur par Whisper (Voice.js).
async function benChatbot() {
  const msgs = [{ from: 'bot', text: 'Bonjour ! Écrivez en français, en arabe ou en tunisien : je peux trouver un repas, redonner votre code, annuler une réservation ou répondre à vos questions.' }]
  let busy = false
  let recorder = null                                  // enregistrement en cours
  // Langue parlée par défaut = langue du profil (Whisper a besoin de savoir quelle langue écouter)
  const me = await api.get('/api/me').catch(() => null)
  let voiceLang = me?.lang === 'ar' ? 'ar' : 'fr'

  const drawMsgs = () => {
    const box = $('#msgs')
    box.innerHTML = msgs.map((m, i) => `<div class="m ${m.from === 'me' ? 'me' : ''}" dir="auto">
      <p style="margin:0;white-space:pre-line">${m.voice ? '🎤 ' : ''}${esc(m.text)}</p>
      ${m.offers?.length ? `<div class="grid" style="margin-top:10px;grid-template-columns:repeat(auto-fill,minmax(200px,1fr))">${m.offers.map((o) => offerCard(o, true)).join('')}</div>` : ''}
      ${m.buttons?.length ? `<div class="row" style="margin-top:10px;gap:6px">${m.buttons.map((b, j) => b.href
        ? `<a class="pill btn-sm" href="${esc(b.href)}">${esc(b.label)}</a>`
        : `<button class="pill btn-sm" data-msg="${i}" data-btn="${j}" ${m.used ? 'disabled' : ''}>${esc(b.label)}</button>`).join('')}</div>` : ''}
      ${m.from === 'bot' && i > 0 ? `<button class="pill btn-sm" data-speak="${i}" aria-label="Écouter la réponse" style="margin-top:8px">🔊</button>` : ''}
      ${m.intent ? `<small class="faint" style="display:block;margin-top:6px">${esc(m.intent)}${m.confidence != null ? ` · confiance ${Math.round(m.confidence * 100)} %` : ''}</small>` : ''}
    </div>`).join('')
      + (busy ? '<div class="m dots" aria-label="L\'assistant écrit"><i></i><i></i><i></i></div>' : '')
    box.scrollTop = box.scrollHeight
    $$('[data-speak]', box).forEach((el) => { el.onclick = () => speak(msgs[Number(el.dataset.speak)].text) })
    $$('[data-btn]', box).forEach((el) => {
      el.onclick = () => {
        const m = msgs[Number(el.dataset.msg)]
        const b = m.buttons[Number(el.dataset.btn)]
        m.used = true                                   // un bouton ne sert qu'une fois
        send({ label: b.label, action: b.action })
      }
    })
  }

  // input : le texte tapé, ou { label, action } quand on clique sur un bouton
  const send = async (input) => {
    if (busy) return
    const isText = typeof input === 'string'
    if (isText && !input.trim()) return
    msgs.push({ from: 'me', text: isText ? input.trim() : input.label })
    if (isText) $('#in').value = ''
    busy = true
    drawMsgs()
    try {
      const r = await api.post('/api/me/chat', isText ? { message: input.trim() } : { action: input.action })
      msgs.push({ from: 'bot', ...r })
    } catch (err) {
      msgs.push({ from: 'bot', text: err.message })
    }
    busy = false
    drawMsgs()
  }
  $('#ask').onsubmit = (e) => { e.preventDefault(); send($('#in').value) }
  $$('[data-chip]').forEach((b) => { b.onclick = () => send(b.dataset.chip) })

  // ---- Message vocal (boutons cachés dans le HTML : on les montre si le navigateur sait enregistrer) ----
  if (voiceSupported()) {
    const mic = $('#mic')
    const vlang = $('#vlang')
    mic.hidden = false
    vlang.hidden = false
    vlang.textContent = voiceLang === 'ar' ? 'عربي' : 'FR'
    vlang.onclick = () => { voiceLang = voiceLang === 'fr' ? 'ar' : 'fr'; vlang.textContent = voiceLang === 'ar' ? 'عربي' : 'FR' }
    const sendWav = async (wav) => {
      recorder = null
      mic.textContent = '🎤'
      mic.classList.remove('btn-sun')
      busy = true
      const mine = { from: 'me', text: '…', voice: true }
      msgs.push(mine)
      drawMsgs()
      try {
        const r = await sendVoice(wav, voiceLang)
        mine.text = r.transcript                          // ce que Whisper a compris
        msgs.push({ from: 'bot', ...r })
      } catch (err) {
        mine.text = '(message vocal)'
        msgs.push({ from: 'bot', text: err.message })
      }
      busy = false
      drawMsgs()
    }
    mic.onclick = async () => {
      if (recorder) { recorder.stop(); return }       // 2e appui : on envoie
      if (busy) return
      recorder = await startRecording(sendWav, (msg) => { recorder = null; mic.textContent = '🎤'; mic.classList.remove('btn-sun'); toast(msg, false) })
      if (recorder) { mic.textContent = '⏹'; mic.classList.add('btn-sun') }
    }
  }

  drawMsgs()
  $('#in').focus()
}
