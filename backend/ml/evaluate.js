// ÉTAPE 4 — Mesure la vraie précision du classifieur, sur des photos qu'il n'a JAMAIS vues.
// Lancer : npm run ml:evaluate   (après npm run ml:embed et npm run ml:train)
//
// 1. Test simple : le modèle entraîné sur "train" est noté sur les photos "test" (20 %)
// 2. Matrice de confusion : quels plats sont pris pour quels autres
// 3. Validation croisée en 5 parts : une note plus fiable quand on a peu de photos
// 4. Comparaison avec CLIP seul (zero-shot, sans entraînement) sur les mêmes photos de test
import fs from 'node:fs'
import path from 'node:path'
import { predict, trainSoftmax, loadClassifier, HYPERPARAMETERS } from '../src/services/classifier.js'
import { runClip } from '../src/services/clip.js'
import { dishById } from '../src/services/dishes.js'

const HERE = import.meta.dirname
const data = JSON.parse(fs.readFileSync(path.join(HERE, 'cache', 'embeddings.json'), 'utf8'))
const classes = data.classes
const pct = (a, b) => `${((a / b) * 100).toFixed(1)} %`
const name = (id) => dishById.get(id)?.fr || id

// ---------------------------------------------------------------------------
// 1. Test simple
// ---------------------------------------------------------------------------
const model = loadClassifier()
if (!model || model.trainedOn !== 'train') {
  console.error("Lancez d'abord : npm run ml:train  (le modèle doit être entraîné SANS les photos de test)")
  process.exit(1)
}
const test = data.items.filter((it) => it.split === 'test')
const results = test.map((it) => ({ ...it, guess: predict(model, it.embedding)[0] }))
const ok = results.filter((r) => r.guess.id === r.label).length

console.log(`\n=== 1. TEST : ${test.length} photos jamais vues ===`)
console.log(`Précision : ${ok}/${test.length} = ${pct(ok, test.length)}\n`)
console.log('Par plat :')
for (const c of classes) {
  const mine = results.filter((r) => r.label === c)
  const good = mine.filter((r) => r.guess.id === c).length
  console.log(`  ${name(c).padEnd(22)} ${good}/${mine.length}  ${'█'.repeat(good)}${'░'.repeat(mine.length - good)}`)
}

// ---------------------------------------------------------------------------
// 2. Les erreurs (matrice de confusion, seulement les cases non nulles hors diagonale)
// ---------------------------------------------------------------------------
console.log('\n=== 2. ERREURS (vrai plat -> réponse du modèle) ===')
const errors = results.filter((r) => r.guess.id !== r.label)
if (!errors.length) console.log('  Aucune erreur sur le test.')
for (const r of errors) {
  console.log(`  ${name(r.label).padEnd(18)} -> ${name(r.guess.id).padEnd(18)} (${Math.round(r.guess.prob * 100)} %)  ${r.file}`)
}

// ---------------------------------------------------------------------------
// 3. Validation croisée en 5 parts (sur les photos d'origine, le miroir reste dans l'entraînement)
// ---------------------------------------------------------------------------
console.log('\n=== 3. VALIDATION CROISÉE (5 parts) ===')
const originals = data.items.filter((it) => !it.augmented)
const FOLDS = 5
// Chaque photo reçoit une part 0..4, en répartissant chaque plat sur les 5 parts (stratification)
const foldOf = new Map()
for (const c of classes) originals.filter((it) => it.label === c).forEach((it, i) => foldOf.set(`${c}/${it.file}`, i % FOLDS))
const scores = []
for (let f = 0; f < FOLDS; f++) {
  const isTest = (it) => foldOf.get(`${it.label}/${it.file}`) === f
  const trainSet = data.items.filter((it) => !isTest(it))                // inclut les miroirs des photos d'entraînement
  const testSet = originals.filter(isTest)
  const m = trainSoftmax(trainSet.map((it) => it.embedding), trainSet.map((it) => classes.indexOf(it.label)), classes.length, HYPERPARAMETERS)
  m.classes = classes
  const good = testSet.filter((it) => predict(m, it.embedding)[0].id === it.label).length
  scores.push(good / testSet.length)
  console.log(`  Tour ${f + 1} : ${good}/${testSet.length} = ${pct(good, testSet.length)}`)
}
const avg = scores.reduce((a, c) => a + c, 0) / FOLDS
const sd = Math.sqrt(scores.reduce((a, c) => a + (c - avg) ** 2, 0) / FOLDS)
console.log(`  Moyenne : ${(avg * 100).toFixed(1)} % (± ${(sd * 100).toFixed(1)})`)

// ---------------------------------------------------------------------------
// 4. Comparaison : CLIP seul (zero-shot), sur les mêmes photos de test, avec les mêmes plats
// ---------------------------------------------------------------------------
console.log('\n=== 4. COMPARAISON avec CLIP seul (zero-shot, sans entraînement) ===')
const prompts = classes.map((c) => dishById.get(c).prompt)
let zsOk = 0
for (const it of test) {
  const buffer = fs.readFileSync(path.join(HERE, 'dataset', it.label, it.file))
  const { probs } = await runClip(buffer, prompts)
  if (classes[probs.indexOf(Math.max(...probs))] === it.label) zsOk++
}
console.log(`  CLIP seul (zero-shot)        : ${zsOk}/${test.length} = ${pct(zsOk, test.length)}`)
console.log(`  Notre modèle (transfer learning) : ${ok}/${test.length} = ${pct(ok, test.length)}`)
console.log(`  Gain apporté par l'entraînement : ${ok - zsOk >= 0 ? '+' : ''}${ok - zsOk} photos bien reconnues\n`)

// ---------------------------------------------------------------------------
// 5. Sauvegarde des résultats (affichés dans l'admin, page "IA photo")
// ---------------------------------------------------------------------------
const METRICS = path.join(HERE, 'model', 'metrics.json')
fs.writeFileSync(METRICS, JSON.stringify({
  evaluatedAt: new Date().toISOString(),
  test: { correct: ok, total: test.length },
  perClass: classes.map((c) => {
    const mine = results.filter((r) => r.label === c)
    return { id: c, name: name(c), correct: mine.filter((r) => r.guess.id === c).length, total: mine.length }
  }),
  errors: errors.map((r) => ({ truth: name(r.label), guess: name(r.guess.id), prob: Math.round(r.guess.prob * 100) })),
  crossValidation: { folds: FOLDS, scores: scores.map((s) => Math.round(s * 1000) / 10), mean: Math.round(avg * 1000) / 10, sd: Math.round(sd * 1000) / 10 },
  zeroShot: { correct: zsOk, total: test.length },
}, null, 2))
console.log('Résultats enregistrés -> ml/model/metrics.json')
