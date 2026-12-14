// LE MODÈLE D'INTENTIONS DU CHATBOT (transfer learning, comme pour les photos)
//
//   phrase ──► e5 (figé, pré-entraîné) ──► 384 nombres  (le SENS)        ┐
//          └─► normalisation ─► TF-IDF n-grammes ─► ~1500 nombres (l'ORTHOGRAPHE) ┴─► softmax ─► intention + confiance
//
// Seule la dernière couche (softmax : poids W et biais b) est apprise sur NOS exemples.
import fs from 'node:fs'
import path from 'node:path'
import { normalize } from './normalize.js'
import { tfidfVector } from './tfidf.js'
import { softmax } from '../classifier.js'

export const CHAT_DIR = path.join(import.meta.dirname, '..', '..', '..', 'ml', 'chat')
export const CHAT_MODEL_FILE = path.join(import.meta.dirname, '..', '..', '..', 'ml', 'model', 'chat-model.json')
export const CHAT_METRICS_FILE = path.join(import.meta.dirname, '..', '..', '..', 'ml', 'model', 'chat-metrics.json')

// Poids de chaque bloc de caractéristiques (choisis par validation croisée, voir ml/chat-train.js)
export const FEATURE_WEIGHTS = { e5: 1, tfidf: 6 }

// Assemble le vecteur d'entrée.
// e5 est standardisé (moyenne 0, écart-type 1 par dimension, calculés sur l'entraînement),
// le TF-IDF est déjà à l'échelle (norme 1) : on le multiplie par un poids.
export function featurize(model, embedding, text, variant = model.variant) {
  const parts = []
  if (variant !== 'tfidf') parts.push(...embedding.map((v, d) => ((v - model.e5Mean[d]) / model.e5Std[d]) * model.weights.e5))
  if (variant !== 'e5') parts.push(...tfidfVector(model.tfidf, normalize(text)).map((v) => v * model.weights.tfidf))
  return parts
}

export function scores(model, x) {
  const p = softmax(model.W.map((w, k) => {
    let s = model.b[k]
    for (let d = 0; d < x.length; d++) if (x[d]) s += w[d] * x[d]
    return s
  }))
  return model.classes.map((id, k) => ({ id, prob: p[k] })).sort((a, c) => c.prob - a.prob)
}

let cache = { mtime: 0, model: null }
export function loadChatModel() {
  try {
    const { mtimeMs } = fs.statSync(CHAT_MODEL_FILE)
    if (mtimeMs !== cache.mtime) cache = { mtime: mtimeMs, model: JSON.parse(fs.readFileSync(CHAT_MODEL_FILE, 'utf8')) }
    return cache.model
  } catch {
    return null
  }
}

