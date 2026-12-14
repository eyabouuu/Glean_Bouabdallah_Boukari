/* ===== Voix : enregistrer un message vocal, lire une réponse à voix haute ===== */
// 1. MediaRecorder enregistre le micro (format compressé du navigateur, ex. webm/opus)
// 2. AudioContext décode le son, OfflineAudioContext le convertit en 16 000 Hz mono
//    (le format qu'attend Whisper sur le serveur)
// 3. On l'emballe en WAV 16 bits (un en-tête de 44 octets + les échantillons)
const VOICE_MAX_SECONDS = 15

const voiceSupported = () => Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder && window.AudioContext)

// Démarre l'enregistrement. Renvoie { stop() } ; onDone(wavBlob) est appelé à la fin
// (quand on appelle stop(), ou automatiquement au bout de 15 s).
async function startRecording(onDone, onError) {
  let stream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  } catch {
    onError('Micro refusé ou introuvable. Autorisez le micro dans votre navigateur.')
    return null
  }
  const chunks = []
  const rec = new MediaRecorder(stream)
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
  rec.onstop = async () => {
    stream.getTracks().forEach((t) => t.stop())          // éteint le micro
    try {
      onDone(await toWav16k(new Blob(chunks, { type: rec.mimeType })))
    } catch {
      onError("Impossible de lire l'enregistrement. Réessayez.")
    }
  }
  rec.start()
  const timer = setTimeout(() => rec.state === 'recording' && rec.stop(), VOICE_MAX_SECONDS * 1000)
  return { stop: () => { clearTimeout(timer); if (rec.state === 'recording') rec.stop() } }
}

// Son enregistré -> WAV 16 kHz mono 16 bits
async function toWav16k(blob) {
  const ctx = new AudioContext()
  const decoded = await ctx.decodeAudioData(await blob.arrayBuffer())
  ctx.close()
  const rate = 16000
  const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * rate), rate)
  const src = offline.createBufferSource()
  src.buffer = decoded
  src.connect(offline.destination)                      // plusieurs canaux -> 1 canal (mono)
  src.start()
  const samples = (await offline.startRendering()).getChannelData(0)

  const buf = new ArrayBuffer(44 + samples.length * 2)
  const v = new DataView(buf)
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  str(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); str(8, 'WAVE')
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true)   // PCM, mono
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true)
  str(36, 'data'); v.setUint32(40, samples.length * 2, true)
  samples.forEach((s, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true))
  return new Blob([buf], { type: 'audio/wav' })
}

// Envoie le WAV au serveur (le client api.js n'envoie que du JSON ou des formulaires)
async function sendVoice(wavBlob, lang) {
  const token = readSession()?.token
  const res = await fetch(`/api/me/chat/voice?lang=${encodeURIComponent(lang)}`, {
    method: 'POST', headers: { 'Content-Type': 'audio/wav', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: wavBlob,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Message vocal non traité.')
  return data
}

// Lit un texte à voix haute (synthèse vocale du navigateur, sans serveur)
function speak(text) {
  if (!window.speechSynthesis) return toast('La lecture à voix haute n’est pas disponible sur ce navigateur.', false)
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = /[؀-ۿ]/.test(text) ? 'ar' : 'fr-FR'
  const voice = speechSynthesis.getVoices().find((x) => x.lang.toLowerCase().startsWith(u.lang.slice(0, 2)))
  if (voice) u.voice = voice
  speechSynthesis.speak(u)
}
