// ÉTAPE 3 — Entraîne notre classifieur (régression softmax) sur les embeddings CLIP.
//
//   npm run ml:train          -> entraîne sur les photos "train" (pour l'évaluer ensuite sur "test")
//   npm run ml:train -- --all -> entraîne le modèle FINAL sur toutes les photos (train + test)
//
// Le modèle : pour chaque plat k, un score  z_k = W_k · x + b_k   (x = embedding de 512 nombres)
// puis softmax(z) transforme les scores en probabilités qui font 100 % au total.
// Paramètres appris : W (nb_plats x 512) et b (nb_plats). CLIP, lui, reste figé.
// Le code de l'entraînement (forward, loss, backward, mise à jour) est dans src/services/classifier.js
import fs from 'node:fs'
import path from 'node:path'
import { trainSoftmax, MODEL_FILE, HYPERPARAMETERS } from '../src/services/classifier.js'
import { dishById } from '../src/services/dishes.js'

const HERE = import.meta.dirname
const DATA = path.join(HERE, 'cache', 'embeddings.json')
// Les hyperparamètres (epochs, taux d'apprentissage, L2…) sont dans src/services/classifier.js

const ALL = process.argv.includes('--all')
const data = JSON.parse(fs.readFileSync(DATA, 'utf8'))
const classes = data.classes

// Chaque dossier du dataset doit avoir ses informations (titre, catégorie…) dans dishes.js
const unknown = classes.filter((c) => !dishById.has(c))
if (unknown.length) {
  console.error(`Ajoutez ces plats dans src/services/dishes.js (id = nom du dossier) : ${unknown.join(', ')}`)
  process.exit(1)
}

const train = data.items.filter((it) => ALL || it.split === 'train')
const X = train.map((it) => it.embedding)
const Y = train.map((it) => classes.indexOf(it.label))

console.log(`Entraînement ${ALL ? 'FINAL (toutes les photos)' : '(photos train seulement)'} : ${X.length} exemples, ${classes.length} plats, ${classes.length * data.dims + classes.length} paramètres`)
console.log('epoch |  loss  | précision (train)')
const t0 = Date.now()
const { mean, std, W, b } = trainSoftmax(X, Y, classes.length, {
  ...HYPERPARAMETERS,
  onEpoch: (epoch, loss, acc) => {
    if (epoch === 1 || epoch % 25 === 0) console.log(`${String(epoch).padStart(5)} | ${loss.toFixed(4)} | ${(acc * 100).toFixed(1)} %`)
  },
})
console.log(`Terminé en ${((Date.now() - t0) / 1000).toFixed(1)} s`)

const round = (v) => Math.round(v * 1e6) / 1e6
fs.mkdirSync(path.dirname(MODEL_FILE), { recursive: true })
fs.writeFileSync(MODEL_FILE, JSON.stringify({
  type: 'softmax-regression-on-clip-embeddings',
  clipModel: data.model,
  trainedOn: ALL ? 'all' : 'train',
  trainedAt: new Date().toISOString(),
  hyperparameters: HYPERPARAMETERS,
  examples: X.length,
  classes,
  mean: mean.map(round),
  std: std.map(round),
  W: W.map((w) => w.map(round)),
  b: b.map(round),
}))
console.log(`Modèle enregistré -> ml/model/classifier.json (entraîné sur ${ALL ? 'toutes les photos' : 'les photos train'})`)
