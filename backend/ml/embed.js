// ÉTAPE 2 — Transforme chaque photo du dataset en "embedding" CLIP (512 nombres).
// Lancer : npm run ml:embed
// Utilise EXACTEMENT le même traitement d'image que le site (src/services/clip.js).
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { runClip, loadClip, MODEL_ID } from '../src/services/clip.js'

const HERE = import.meta.dirname
const DATASET = path.join(HERE, 'dataset')
const OUT = path.join(HERE, 'cache', 'embeddings.json')
const TEST_RATIO = 0.2          // 20 % des photos gardées pour le test
const SEED = 42                 // graine du mélange : même découpage à chaque lancement
const IMAGE_EXT = /\.(jpe?g|png|webp)$/i

// Petit générateur de nombres "aléatoires" mais reproductible (même graine = même suite)
function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Mélange de Fisher-Yates
function shuffle(list, seed) {
  const rand = mulberry32(seed)
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Photo -> vecteur de 512 nombres de longueur 1 (arrondi pour un fichier plus léger)
async function embed(buffer) {
  const { embedding } = await runClip(buffer)
  return embedding.map((x) => Math.round(x * 1e5) / 1e5)
}

console.log('Chargement de CLIP…')
await loadClip()

const classes = fs.readdirSync(DATASET, { withFileTypes: true })
  .filter((d) => d.isDirectory()).map((d) => d.name).sort()

const items = []
const t0 = Date.now()
for (const label of classes) {
  const files = shuffle(fs.readdirSync(path.join(DATASET, label)).filter((f) => IMAGE_EXT.test(f)).sort(), SEED)
  const nTest = Math.max(2, Math.round(files.length * TEST_RATIO))

  for (const [i, file] of files.entries()) {
    const split = i < nTest ? 'test' : 'train'
    const buffer = fs.readFileSync(path.join(DATASET, label, file))
    items.push({ file, label, split, augmented: false, embedding: await embed(buffer) })

    // Augmentation de données : la photo en miroir, SEULEMENT pour l'entraînement
    if (split === 'train') {
      const mirrored = await sharp(buffer).rotate().flop().toBuffer()
      items.push({ file, label, split, augmented: true, embedding: await embed(mirrored) })
    }
  }

  const mine = items.filter((x) => x.label === label)
  const nTrain = mine.filter((x) => x.split === 'train' && !x.augmented).length
  console.log(`  ${label.padEnd(18)} ${String(nTrain).padStart(3)} entraînement (+ miroir) | ${nTest} test`)
}

fs.mkdirSync(path.dirname(OUT), { recursive: true })
fs.writeFileSync(OUT, JSON.stringify({ model: MODEL_ID, dims: items[0].embedding.length, classes, items }))
console.log(`${items.length} embeddings de ${items[0].embedding.length} nombres en ${Math.round((Date.now() - t0) / 1000)} s -> ml/cache/embeddings.json`)
