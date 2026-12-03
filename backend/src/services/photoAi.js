// TRAITEMENT DE PHOTO PAR IA
//
// 1. cleanPhoto()   : nettoie la photo d'une offre avant de la publier (sharp)
//    - la remet dans le bon sens (les téléphones enregistrent la rotation dans les métadonnées EXIF)
//    - la réduit à 1600 px maximum (pages plus rapides, disque moins rempli)
//    - SUPPRIME les métadonnées EXIF : elles peuvent contenir la position GPS exacte du téléphone
// 2. analyzePhoto() : reconnaît le plat et propose titre, catégorie, étiquettes, allergènes
//    probables ; vérifie aussi que la photo montre bien de la nourriture.
//
// Deux "cerveaux" qui partagent la même analyse CLIP de la photo (une seule passe du modèle) :
//   a) NOTRE classifieur entraîné (transfer learning, ml/) : spécialiste des plats tunisiens
//      de notre dataset (couscous, nwasser, rechta, mloukhia…) -> ~85-90 % de réussite
//   b) CLIP en zero-shot : généraliste, compare la photo à des phrases (pizza, burger, voiture…)
//      -> sert pour les plats hors dataset ET pour vérifier que c'est bien de la nourriture.
// Tout tourne sur notre serveur : gratuit, sans clé, la photo ne part chez personne.
import { readFile, writeFile } from 'node:fs/promises'
import sharp from 'sharp'
import { loadClip, runClip } from './clip.js'
import { DISHES, NOT_FOOD, dishById } from './dishes.js'
import { loadClassifier, predict } from './classifier.js'

// ---------------------------------------------------------------------------
// 1. Nettoyage de la photo
// ---------------------------------------------------------------------------

export async function cleanPhoto(filePath) {
  const input = await readFile(filePath)
  const image = sharp(input, { failOn: 'error' })
  const { format } = await image.metadata()
  let output = image
    .rotate()                                                   // applique l'orientation EXIF
    .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
  // Ré-encodage dans le même format. sharp n'écrit AUCUNE métadonnée par défaut.
  if (format === 'png') output = output.png({ compressionLevel: 9 })
  else if (format === 'webp') output = output.webp({ quality: 82 })
  else output = output.jpeg({ quality: 82, mozjpeg: true })
  await writeFile(filePath, await output.toBuffer())
}

// ---------------------------------------------------------------------------
// 2. Chargement au démarrage du serveur
// ---------------------------------------------------------------------------

export const loadModel = loadClip

export function warmUpModel() {
  const t0 = Date.now()
  loadClip()
    .then(() => {
      const clf = loadClassifier()
      console.log(`IA photo prête en ${Math.round((Date.now() - t0) / 1000)} s : CLIP + ${clf
        ? `classifieur entraîné (${clf.classes.length} plats, ${clf.examples} exemples)`
        : 'aucun classifieur entraîné (zero-shot seul)'}`)
    })
    .catch((err) => console.error('IA photo indisponible pour le moment :', err.message))
}

// ---------------------------------------------------------------------------
// 3. Analyse
// ---------------------------------------------------------------------------

const CANDIDATES = [...DISHES.map((d) => ({ ...d, food: true })), ...NOT_FOOD.map((n) => ({ ...n, food: false }))]
const PROMPTS = CANDIDATES.map((c) => c.prompt)

// Seuils choisis en testant sur de vraies photos
const FOOD_THRESHOLD = 0.5        // part totale "nourriture" (zero-shot) pour accepter la photo
const ZERO_SHOT_MIN = 0.3         // confiance minimale du zero-shot pour proposer un plat
const CLASSIFIER_MIN = 0.45       // confiance minimale du classifieur entraîné
const ZERO_SHOT_OVERRIDE = 0.6    // si le zero-shot est sûr d'un plat que le classifieur NE CONNAÎT PAS
                                  // (pizza, escalope…), on le croit plutôt que le classifieur

const pctOf = (p) => Math.round(p * 100)

export async function analyzePhoto(buffer) {
  // Une seule passe de CLIP : embedding (pour le classifieur) + probabilités zero-shot
  const { embedding, probs } = await runClip(buffer, PROMPTS)

  // ---- a) zero-shot : nourriture ou pas ? quel plat ? ----
  const zeroShot = CANDIDATES.map((c, i) => ({ ...c, score: probs[i] })).sort((a, b) => b.score - a.score)
  const foodScore = zeroShot.filter((s) => s.food).reduce((sum, s) => sum + s.score, 0)
  const isFood = foodScore >= FOOD_THRESHOLD
  const zsBest = zeroShot.find((s) => s.food)

  // ---- b) notre classifieur entraîné ----
  const classifier = loadClassifier()
  const trained = classifier ? predict(classifier, embedding) : null

  let pick = null
  if (isFood && trained) {
    const best = trained[0]
    const zsKnowsOtherDish = !classifier.classes.includes(zsBest.id) && zsBest.score >= ZERO_SHOT_OVERRIDE
    if (best.prob >= CLASSIFIER_MIN && !zsKnowsOtherDish) {
      pick = {
        dish: dishById.get(best.id),
        confidence: best.prob,
        source: 'classifieur',
        predictions: trained.slice(0, 5).map((p) => ({ label: dishById.get(p.id)?.fr || p.id, probability: pctOf(p.prob), food: true })),
      }
    }
  }
  if (!pick && isFood && zsBest.score >= ZERO_SHOT_MIN) {
    pick = { dish: zsBest, confidence: zsBest.score, source: 'zero-shot' }
  }

  const predictions = pick?.predictions
    || zeroShot.slice(0, 5).map((s) => ({ label: s.fr, probability: pctOf(s.score), food: s.food }))

  return {
    isFood,
    confidence: pick ? pctOf(pick.confidence) : 0,
    source: pick?.source || 'zero-shot',
    suggestion: pick
      ? { title: pick.dish.title, category: pick.dish.category, tags: pick.dish.tags, allergens: pick.dish.allergens, detected: pick.dish.fr }
      : null,
    predictions,
    message: !isFood
      ? `Cette photo ne semble pas montrer de la nourriture (plutôt : ${zeroShot[0].fr}). Vérifiez qu'il s'agit bien du don.`
      : pick
        ? `Ressemble à : ${pick.dish.fr} (${pctOf(pick.confidence)} %). Vérifiez les suggestions avant de publier.`
        : `Nourriture détectée, mais le plat est incertain (peut-être : ${zsBest.fr}). Remplissez le formulaire vous-même.`,
  }
}
