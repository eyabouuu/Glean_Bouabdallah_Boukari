// MESSAGES VOCAUX : la voix devient du texte, puis passe dans le chatbot habituel.
//
//   🎤 navigateur : enregistre, convertit en WAV 16 kHz mono ─► POST /api/me/chat/voice
//   serveur : WAV -> nombres (échantillons) -> Whisper (local) -> texte -> chat()
//
// Whisper (OpenAI, open source) est un modèle "encodeur-décodeur" : l'encodeur écoute le son
// (spectrogramme), le décodeur écrit le texte mot à mot. Il est multilingue (français, arabe…).
// Comme CLIP et e5, il tourne SUR NOTRE SERVEUR : la voix n'est envoyée à aucun service externe,
// et elle n'est pas enregistrée (seul le texte reconnu est noté dans chat_log).
import path from 'node:path'
import { pipeline, env } from '@huggingface/transformers'

env.cacheDir = path.join(import.meta.dirname, '..', '..', '..', '.cache', 'models')
export const WHISPER_ID = 'Xenova/whisper-small'
export const SAMPLE_RATE = 16000          // Whisper travaille à 16 000 échantillons par seconde
export const MAX_SECONDS = 15

let loading = null
export function loadWhisper() {
  if (!loading) {
    // q8 : version quantifiée (~250 Mo au lieu de ~970 Mo)
    loading = pipeline('automatic-speech-recognition', WHISPER_ID, {
      dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' },
    }).catch((err) => { loading = null; throw err })
  }
  return loading
}

export class AudioError extends Error {}

// Lit un fichier WAV (PCM 16 bits) -> Float32Array mono à 16 kHz, valeurs entre -1 et 1
export function decodeWav(buf) {
  if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new AudioError('Fichier audio invalide (WAV attendu).')
  }
  let pos = 12
  let fmt = null
  while (pos + 8 <= buf.length) {
    const id = buf.toString('ascii', pos, pos + 4)
    const size = buf.readUInt32LE(pos + 4)
    const start = pos + 8
    if (id === 'fmt ') {
      fmt = { format: buf.readUInt16LE(start), channels: buf.readUInt16LE(start + 2), rate: buf.readUInt32LE(start + 4), bits: buf.readUInt16LE(start + 14) }
    } else if (id === 'data') {
      if (!fmt || fmt.format !== 1 || fmt.bits !== 16) throw new AudioError('Format audio non pris en charge (PCM 16 bits attendu).')
      const end = Math.min(buf.length, start + size)
      const frames = Math.floor((end - start) / (2 * fmt.channels))
      // Moyenne des canaux (stéréo -> mono)
      const mono = new Float32Array(frames)
      for (let i = 0; i < frames; i++) {
        let s = 0
        for (let c = 0; c < fmt.channels; c++) s += buf.readInt16LE(start + (i * fmt.channels + c) * 2)
        mono[i] = s / fmt.channels / 32768
      }
      return resample(mono, fmt.rate)
    }
    pos = start + size + (size % 2)
  }
  throw new AudioError('Fichier audio vide.')
}

// Ré-échantillonnage linéaire vers 16 kHz (si le WAV a une autre fréquence)
function resample(samples, rate) {
  if (rate === SAMPLE_RATE) return samples
  const out = new Float32Array(Math.floor((samples.length * SAMPLE_RATE) / rate))
  const ratio = rate / SAMPLE_RATE
  for (let i = 0; i < out.length; i++) {
    const x = i * ratio
    const i0 = Math.floor(x)
    const i1 = Math.min(i0 + 1, samples.length - 1)
    out[i] = samples[i0] + (samples[i1] - samples[i0]) * (x - i0)
  }
  return out
}

// Son -> texte. language : 'fr' ou 'ar' (ce que la personne a choisi), ou null pour détecter
export async function transcribe(wavBuffer, language = null) {
  const audio = decodeWav(wavBuffer)
  const seconds = audio.length / SAMPLE_RATE
  if (seconds < 0.3) throw new AudioError('Message vocal trop court.')
  if (seconds > MAX_SECONDS + 1) throw new AudioError(`Message vocal trop long (${MAX_SECONDS} secondes maximum).`)
  // Silence complet (micro coupé) : inutile de faire travailler Whisper
  let peak = 0
  for (const v of audio) if (Math.abs(v) > peak) peak = Math.abs(v)
  if (peak < 0.01) throw new AudioError("Je n'entends rien : vérifiez votre micro.")

  const asr = await loadWhisper()
  const out = await asr(audio, { task: 'transcribe', ...(language ? { language } : {}) })
  let text = String(out.text || '').trim()
  // Sur du bruit, Whisper "hallucine" parfois : "...", ou des génériques de sous-titres vus à
  // l'entraînement ("Sous-titres réalisés par la communauté d'Amara.org"). On les ignore.
  if (!/\p{L}/u.test(text) || /amara\.org|sous-titr|merci d'avoir regard/i.test(text)) text = ''
  return { text, seconds: Number(seconds.toFixed(1)) }
}
