// Notre classifieur entraîné (transfer learning) : régression softmax sur les embeddings CLIP.
// - trainSoftmax() : l'entraînement (utilisé par ml/train.js et ml/evaluate.js)
// - loadClassifier() / predict() : la prédiction (utilisée par le site)
import fs from 'node:fs'
import path from 'node:path'

export const MODEL_FILE = path.join(import.meta.dirname, '..', '..', 'ml', 'model', 'classifier.json')

// Hyperparamètres : les réglages que NOUS choisissons (le modèle ne les apprend pas)
export const HYPERPARAMETERS = {
  epochs: 300,          // nombre de passages complets sur les données d'entraînement
  learningRate: 0.05,   // taille du "pas" à chaque mise à jour des poids
  l2: 0.01,             // régularisation : pénalise les poids trop grands (contre le sur-apprentissage)
  seed: 7,              // graine pour l'initialisation aléatoire des poids
}

export function softmax(z) {
  const m = Math.max(...z)                      // "stable" : on retire le max avant l'exponentielle
  const e = z.map((v) => Math.exp(v - m))
  const s = e.reduce((a, c) => a + c, 0)
  return e.map((v) => v / s)
}

function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Entraîne le classifieur.
// X : liste d'embeddings (512 nombres), Y : indice de la classe de chaque exemple, K : nombre de classes
// onEpoch(epoch, loss, accuracy) : facultatif, pour afficher la progression
// standardize : false si les entrées sont déjà à la bonne échelle (utilisé par le chatbot)
export function trainSoftmax(X, Y, K, { epochs = 300, learningRate = 0.05, l2 = 0.01, seed = 7, standardize = true, onEpoch } = {}) {
  const N = X.length
  const D = X[0].length

  // Normalisation des entrées (moyenne 0, écart-type 1), calculée sur l'entraînement uniquement
  const mean = new Array(D).fill(0)
  const std = new Array(D).fill(0)
  if (standardize) {
    for (const x of X) for (let d = 0; d < D; d++) mean[d] += x[d] / N
    for (const x of X) for (let d = 0; d < D; d++) std[d] += (x[d] - mean[d]) ** 2 / N
    for (let d = 0; d < D; d++) std[d] = Math.sqrt(std[d]) || 1
  } else std.fill(1)
  const Xn = X.map((x) => x.map((v, d) => (v - mean[d]) / std[d]))

  // Poids des classes : une petite classe compte autant qu'une grande
  const counts = new Array(K).fill(0)
  for (const y of Y) counts[y]++
  const classWeight = counts.map((c) => (c ? N / (K * c) : 0))

  // Petits poids aléatoires au départ
  const rand = mulberry32(seed)
  const W = Array.from({ length: K }, () => Array.from({ length: D }, () => (rand() - 0.5) * 0.02))
  const b = new Array(K).fill(0)
  const forward = (x) => softmax(W.map((w, k) => w.reduce((s, wd, d) => s + wd * x[d], b[k])))

  for (let epoch = 1; epoch <= epochs; epoch++) {
    const gW = Array.from({ length: K }, () => new Array(D).fill(0))
    const gb = new Array(K).fill(0)
    let loss = 0
    let correct = 0
    for (let i = 0; i < N; i++) {
      const p = forward(Xn[i])                     // ① forward : probabilités
      const y = Y[i]
      const cw = classWeight[y]
      loss += -Math.log(p[y] + 1e-12) * cw         // ② loss : entropie croisée
      if (p.indexOf(Math.max(...p)) === y) correct++
      for (let k = 0; k < K; k++) {                // ③ backward : gradient = p_k - 1(k = vraie classe)
        const g = (p[k] - (k === y ? 1 : 0)) * cw
        gb[k] += g
        for (let d = 0; d < D; d++) gW[k][d] += g * Xn[i][d]
      }
    }
    for (let k = 0; k < K; k++) {                  // ④ mise à jour : un pas contre le gradient (+ L2)
      for (let d = 0; d < D; d++) W[k][d] -= learningRate * (gW[k][d] / N + l2 * W[k][d])
      b[k] -= learningRate * (gb[k] / N)
    }
    if (onEpoch) {
      const l2Term = (l2 / 2) * W.reduce((s, w) => s + w.reduce((a, v) => a + v * v, 0), 0)
      onEpoch(epoch, loss / N + l2Term, correct / N)
    }
  }
  return { mean, std, W, b }
}

// Probabilités pour chaque classe, triées de la plus probable à la moins probable
export function predict(model, embedding) {
  const x = embedding.map((v, d) => (v - model.mean[d]) / model.std[d])
  const p = softmax(model.W.map((w, k) => w.reduce((s, wd, d) => s + wd * x[d], model.b[k])))
  return model.classes.map((id, k) => ({ id, prob: p[k] })).sort((a, c) => c.prob - a.prob)
}

// Lit ml/model/classifier.json (null si aucun modèle n'a encore été entraîné).
// Relu automatiquement si le fichier change (après un nouvel entraînement).
let cache = { mtime: 0, model: null }
export function loadClassifier() {
  try {
    const { mtimeMs } = fs.statSync(MODEL_FILE)
    if (mtimeMs !== cache.mtime) cache = { mtime: mtimeMs, model: JSON.parse(fs.readFileSync(MODEL_FILE, 'utf8')) }
    return cache.model
  } catch {
    return null
  }
}
