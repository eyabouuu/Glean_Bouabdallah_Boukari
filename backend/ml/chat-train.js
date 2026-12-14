// ENTRAÎNEMENT ET ÉVALUATION DU CHATBOT (même protocole que pour les photos)
//   npm run chat:train
//
// 1. Les exemples de ml/chat/intents.json (+ les messages corrigés par l'admin) sont encodés par e5.
// 2. On compare 3 modèles : TF-IDF seul, e5 seul, e5 + TF-IDF
//      - sur un jeu de TEST jamais vu (séparation 80/20 stratifiée, graine 42)
//      - par validation croisée en 5 parties (chaque exemple est testé une fois)
// 3. On choisit le seuil de confiance (en dessous : le chatbot demande une précision).
// 4. On évalue la FAQ (chaque question retirée, puis retrouvée parmi les autres).
// 5. Le modèle FINAL (e5 + TF-IDF) est entraîné sur tous les exemples -> ml/model/chat-model.json
import fs from 'node:fs'
import path from 'node:path'
import { encode, ENCODER_ID } from '../src/services/chat/encoder.js'
import { normalize } from '../src/services/chat/normalize.js'
import { fitTfidf } from '../src/services/chat/tfidf.js'
import { featurize, scores, CHAT_DIR, CHAT_MODEL_FILE, CHAT_METRICS_FILE, FEATURE_WEIGHTS } from '../src/services/chat/model.js'
import { cosine } from '../src/services/chat/faq.js'
import { trainSoftmax } from '../src/services/classifier.js'

export const CHAT_HYPERPARAMETERS = { epochs: 200, learningRate: 1, l2: 0.001, seed: 7 }
const VARIANTS = ['tfidf', 'e5', 'e5+tfidf']
const CACHE = path.join(import.meta.dirname, 'cache', 'chat-embeddings.json')

// ---------- Données ----------
const { intents } = JSON.parse(fs.readFileSync(path.join(CHAT_DIR, 'intents.json'), 'utf8'))
const classes = Object.keys(intents)
let items = Object.entries(intents).flatMap(([label, texts]) => texts.map((text) => ({ text, label, source: 'exemple' })))

// Apprentissage actif : messages réels mal compris, puis corrigés par l'admin
try {
  const { default: pool } = await import('../src/db.js')
  const { rows } = await pool.query(
    `SELECT message, corrected_intent FROM chat_log WHERE corrected_intent IS NOT NULL`)
  const known = new Set(items.map((i) => i.text))
  const added = rows.filter((r) => classes.includes(r.corrected_intent) && !known.has(r.message))
  items.push(...added.map((r) => ({ text: r.message, label: r.corrected_intent, source: 'admin' })))
  console.log(`Messages corrigés par l'admin ajoutés : ${added.length}`)
  await pool.end()
} catch (err) {
  console.log(`(messages corrigés non lus : ${err.message})`)
}
console.log(`${items.length} exemples, ${classes.length} intentions : ${classes.join(', ')}`)

// ---------- Encodage e5 (avec cache : on ne ré-encode que les nouvelles phrases) ----------
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {}
const missing = [...new Set(items.map((i) => i.text))].filter((t) => !cache[t])
if (missing.length) {
  console.log(`Encodage de ${missing.length} phrases avec ${ENCODER_ID}…`)
  const vecs = await encode(missing)
  missing.forEach((t, i) => { cache[t] = vecs[i] })
  fs.mkdirSync(path.dirname(CACHE), { recursive: true })
  fs.writeFileSync(CACHE, JSON.stringify(cache))
}
for (const it of items) it.embedding = cache[it.text]

// ---------- Outils ----------
function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
// Mélange reproductible + répartition en `k` parts avec la même proportion de chaque intention
function stratifiedFolds(list, k, seed) {
  const rand = mulberry32(seed)
  const folds = Array.from({ length: k }, () => [])
  for (const c of classes) {
    const own = list.filter((it) => it.label === c)
    for (let i = own.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [own[i], own[j]] = [own[j], own[i]] }
    own.forEach((it, i) => folds[i % k].push(it))
  }
  return folds
}

// Entraîne un modèle (variante choisie) sur `train`
function fit(train, variant) {
  const D = train[0].embedding.length
  const e5Mean = new Array(D).fill(0)
  const e5Std = new Array(D).fill(0)
  for (const it of train) for (let d = 0; d < D; d++) e5Mean[d] += it.embedding[d] / train.length
  for (const it of train) for (let d = 0; d < D; d++) e5Std[d] += (it.embedding[d] - e5Mean[d]) ** 2 / train.length
  for (let d = 0; d < D; d++) e5Std[d] = Math.sqrt(e5Std[d]) || 1
  const model = {
    variant, classes, weights: FEATURE_WEIGHTS, e5Mean, e5Std,
    tfidf: fitTfidf(train.map((it) => normalize(it.text))),
  }
  const X = train.map((it) => featurize(model, it.embedding, it.text, variant))
  const Y = train.map((it) => classes.indexOf(it.label))
  // e5 est déjà standardisé et le TF-IDF déjà à l'échelle : pas de 2e standardisation
  const { W, b } = trainSoftmax(X, Y, classes.length, { ...CHAT_HYPERPARAMETERS, standardize: false })
  return { ...model, W, b }
}
const predictOne = (model, it) => scores(model, featurize(model, it.embedding, it.text))

// Exactitude, F1 macro, matrice de confusion
function report(pairs) {
  const K = classes.length
  const confusion = Array.from({ length: K }, () => new Array(K).fill(0))
  for (const { truth, pred } of pairs) confusion[classes.indexOf(truth)][classes.indexOf(pred)]++
  const perClass = classes.map((c, k) => {
    const tp = confusion[k][k]
    const fn = confusion[k].reduce((s, v) => s + v, 0) - tp
    const fp = confusion.reduce((s, row) => s + row[k], 0) - tp
    const precision = tp + fp ? tp / (tp + fp) : 0
    const recall = tp + fn ? tp / (tp + fn) : 0
    return { id: c, precision, recall, f1: precision + recall ? (2 * precision * recall) / (precision + recall) : 0, support: tp + fn }
  })
  const correct = pairs.filter((p) => p.truth === p.pred).length
  return {
    accuracy: correct / pairs.length, correct, total: pairs.length,
    macroF1: perClass.reduce((s, c) => s + c.f1, 0) / K, perClass, confusion,
  }
}
const pct = (v) => `${(v * 100).toFixed(1)} %`

// ---------- 1. Test 80/20 ----------
const folds5 = stratifiedFolds(items, 5, 42)
const testSet = folds5[0]
const trainSet = folds5.slice(1).flat()
console.log(`\nTest 80/20 : ${trainSet.length} pour apprendre, ${testSet.length} pour tester (jamais vus)`)
const comparison = {}
for (const v of VARIANTS) {
  const t0 = Date.now()
  const m = fit(trainSet, v)
  const r = report(testSet.map((it) => ({ truth: it.label, pred: predictOne(m, it)[0].id })))
  comparison[v] = { test: r }
  console.log(`  ${v.padEnd(9)} exactitude ${pct(r.accuracy)}  F1 macro ${pct(r.macroF1)}  (${((Date.now() - t0) / 1000).toFixed(1)} s)`)
}

// ---------- 2. Validation croisée en 5 parties ----------
console.log('\nValidation croisée (5 parties) :')
let outOfFold = []
for (const v of VARIANTS) {
  const pairs = []
  for (let f = 0; f < 5; f++) {
    const m = fit(folds5.filter((_, i) => i !== f).flat(), v)
    for (const it of folds5[f]) {
      const p = predictOne(m, it)
      pairs.push({ truth: it.label, pred: p[0].id, prob: p[0].prob, text: it.text })
    }
  }
  const r = report(pairs)
  comparison[v].cv = { accuracy: r.accuracy, macroF1: r.macroF1 }
  if (v === 'e5+tfidf') outOfFold = pairs
  console.log(`  ${v.padEnd(9)} exactitude ${pct(r.accuracy)}  F1 macro ${pct(r.macroF1)}`)
}

// ---------- 3. Seuil de confiance (sur les prédictions de la validation croisée) ----------
console.log('\nSeuil de confiance (modèle e5+tfidf) : au-dessus -> on répond, en dessous -> on demande une précision')
const thresholds = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8].map((t) => {
  const kept = outOfFold.filter((p) => p.prob >= t)
  return { threshold: t, coverage: kept.length / outOfFold.length, accuracy: kept.filter((p) => p.truth === p.pred).length / (kept.length || 1) }
})
for (const t of thresholds) console.log(`  ≥ ${t.threshold}  répond à ${pct(t.coverage)} des messages, juste à ${pct(t.accuracy)}`)
// Le plus petit seuil qui donne au moins 95 % de bonnes réponses
const chosen = thresholds.find((t) => t.accuracy >= 0.95) || thresholds[thresholds.length - 1]
console.log(`  -> seuil choisi : ${chosen.threshold}`)
const errors = outOfFold.filter((p) => p.truth !== p.pred).map((p) => ({ text: p.text, truth: p.truth, pred: p.pred, prob: Number(p.prob.toFixed(2)) }))

// ---------- 4. FAQ : chaque question est retirée puis recherchée parmi les autres ----------
const { faq } = JSON.parse(fs.readFileSync(path.join(CHAT_DIR, 'faq.json'), 'utf8'))
const faqQ = faq.flatMap((e) => e.questions.map((q) => ({ id: e.id, q })))
const faqVec = await encode(faqQ.map((x) => x.q))
let faqOk = 0
const faqScores = []
faqQ.forEach((x, i) => {
  let best = null
  faqQ.forEach((y, j) => {
    if (i === j) return
    const s = cosine(faqVec[i], faqVec[j])
    if (!best || s > best.s) best = { s, id: y.id }
  })
  if (best.id === x.id) faqOk++
  faqScores.push(best.s)
})
// Seuil FAQ : les messages qui ne sont PAS des questions (autres intentions) ont-ils un score bas ?
const notQuestion = items.filter((it) => it.label !== 'question').map((it) => Math.max(...faqVec.map((v) => cosine(it.embedding, v))))
const isQuestion = items.filter((it) => it.label === 'question').map((it) => Math.max(...faqVec.map((v) => cosine(it.embedding, v))))
const quantile = (arr, q) => [...arr].sort((a, b) => a - b)[Math.floor(q * (arr.length - 1))]
const faqThreshold = Number(quantile(notQuestion, 0.95).toFixed(3))
const faqMetrics = {
  questions: faqQ.length, entries: faq.length, leaveOneOutAccuracy: faqOk / faqQ.length, threshold: faqThreshold,
  questionScoreMedian: quantile(isQuestion, 0.5), otherScoreP95: faqThreshold,
}
console.log(`\nFAQ : ${faq.length} réponses, ${faqQ.length} formulations`)
console.log(`  question retirée puis retrouvée : ${pct(faqMetrics.leaveOneOutAccuracy)}`)
console.log(`  seuil FAQ (95 % des messages hors FAQ sont en dessous) : ${faqThreshold}`)

// ---------- 5. Modèle final sur tous les exemples ----------
const t0 = Date.now()
const final = fit(items, 'e5+tfidf')
const round = (v) => Math.round(v * 1e5) / 1e5
fs.mkdirSync(path.dirname(CHAT_MODEL_FILE), { recursive: true })
fs.writeFileSync(CHAT_MODEL_FILE, JSON.stringify({
  type: 'softmax-on-e5-and-char-tfidf', encoder: ENCODER_ID, trainedAt: new Date().toISOString(),
  hyperparameters: CHAT_HYPERPARAMETERS, examples: items.length,
  threshold: chosen.threshold, faqThreshold,
  variant: final.variant, classes, weights: final.weights,
  e5Mean: final.e5Mean.map(round), e5Std: final.e5Std.map(round), tfidf: { vocab: final.tfidf.vocab, idf: final.tfidf.idf.map(round) },
  W: final.W.map((w) => w.map(round)), b: final.b.map(round),
}))
const params = final.W.length * final.W[0].length + final.b.length
console.log(`\nModèle final : ${items.length} exemples, ${params} paramètres, entraîné en ${((Date.now() - t0) / 1000).toFixed(1)} s -> ml/model/chat-model.json`)

fs.writeFileSync(CHAT_METRICS_FILE, JSON.stringify({
  evaluatedAt: new Date().toISOString(), encoder: ENCODER_ID, hyperparameters: CHAT_HYPERPARAMETERS,
  examples: items.length, fromAdmin: items.filter((i) => i.source === 'admin').length, classes, parameters: params,
  perClassCount: Object.fromEntries(classes.map((c) => [c, items.filter((i) => i.label === c).length])),
  comparison, threshold: chosen.threshold, thresholds, faq: faqMetrics, errors,
}, null, 2))
console.log('Métriques -> ml/model/chat-metrics.json (page Admin > IA)')
process.exit(0)
