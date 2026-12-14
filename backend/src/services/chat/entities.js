// EXTRACTION D'ENTITÉS : les détails utiles dans la phrase, en plus de l'intention.
//   "fama couscous bla gluten ?" -> plat = couscous, sans = [gluten]
// Méthode : un lexique (mots en français, tunisien et arabe) + correspondance approximative
// (distance de Levenshtein) pour tolérer les fautes de frappe ("couscouss", "pizzza").
import { normalize } from './normalize.js'

// Ce que la personne peut chercher. `match` = mots cherchés dans le titre / la catégorie / les
// étiquettes des offres ; `say` = comment on le nomme dans la réponse.
export const FOODS = [
  { id: 'couscous', ar: 'كسكسي', say: 'couscous', match: ['couscous'], words: ['couscous', 'kousksi', 'kouskous', 'kousksou', 'كسكسي', 'كسكس'] },
  { id: 'pain', ar: 'خبز', say: 'pain', match: ['pain', 'baguette', 'tabouna', 'boulangerie'], words: ['pain', 'baguette', 'khobz', 'tabouna', 'خبز', 'طابونه', 'boulangerie'] },
  { id: 'pizza', ar: 'بيتزا', say: 'pizza', match: ['pizza', 'pizzeria'], words: ['pizza', 'بيتزا'] },
  { id: 'brik', ar: 'بريك', say: 'brik', match: ['brik'], words: ['brik', 'briks', 'بريك'] },
  { id: 'lablabi', ar: 'لبلابي', say: 'lablabi', match: ['lablabi'], words: ['lablabi', 'leblebi', 'لبلابي'] },
  { id: 'soupe', ar: 'شربة', say: 'soupe', match: ['soupe', 'chorba', 'lablabi'], words: ['soupe', 'chorba', 'shorba', 'حساء', 'شربه', 'sopa'] },
  { id: 'mloukhia', ar: 'ملوخية', say: 'mloukhia', match: ['mloukhia'], words: ['mloukhia', 'mlou5ia', 'ملوخيه'] },
  { id: 'ojja', ar: 'عجة', say: 'ojja', match: ['ojja'], words: ['ojja', 'عجه'] },
  { id: 'kafteji', ar: 'كفتاجي', say: 'kafteji', match: ['kafteji'], words: ['kafteji', 'كفتاجي'] },
  { id: 'pates', ar: 'مقرونة', say: 'pâtes', match: ['pates', 'makrouna', 'rechta', 'nwasser'], words: ['pates', 'pate', 'makrouna', 'maqrouna', 'rechta', 'nwasser', 'مقرونه', 'رشته'] },
  { id: 'riz', ar: 'روز', say: 'riz', match: ['riz'], words: ['riz', 'rouz', 'روز', 'أرز', 'ارز'] },
  { id: 'poulet', ar: 'دجاج', say: 'poulet', match: ['poulet', 'escalope', 'chicken'], words: ['poulet', 'djej', 'dejej', 'دجاج', 'escalope'] },
  { id: 'poisson', ar: 'حوت', say: 'poisson', match: ['poisson'], words: ['poisson', 'hout', 'حوت', 'سمك'] },
  { id: 'viande', ar: 'لحم', say: 'viande', match: ['viande', 'kamounia', 'brochette', 'mloukhia', 'jelbana'], words: ['viande', 'lham', 'لحم'] },
  { id: 'salade', ar: 'سلطة', say: 'salade', match: ['salade', 'mechouia'], words: ['salade', 'slata', 'mechouia', 'سلطه'] },
  { id: 'sandwich', ar: 'كسكروت', say: 'sandwich', match: ['sandwich'], words: ['sandwich', 'kaskrout', 'casse-croute', 'كسكروت'] },
  { id: 'dessert', ar: 'حلويات', say: 'dessert', match: ['patisserie', 'dessert', 'croissant', 'gateau', 'bambalouni', 'makroudh', 'viennoiserie'], words: ['dessert', 'sucre', 'gateau', 'patisserie', 'croissant', 'croissants', 'hlou', 'hloua', 'حلو', 'حلويات', 'bambalouni', 'makroudh'] },
  { id: 'vegetarien', ar: 'نباتي', say: 'végétarien', tag: 'vegetarien', words: ['vegetarien', 'vegetarienne', 'veggie', 'نباتي'] },
]

// Allergènes (valeurs exactes utilisées dans les offres) et la façon de les dire
export const ALLERGENS = [
  { id: 'gluten', words: ['gluten', 'glutin', 'غلوتين', 'قلوتين'] },
  { id: 'lactose', words: ['lactose', 'lait', 'laitier', 'halib', 'حليب'] },
  { id: 'œufs', words: ['oeuf', 'oeufs', 'adham', 'بيض'] },
  { id: 'poisson', words: ['poisson', 'hout', 'حوت'] },
  { id: 'fruits à coque', words: ['noix', 'amande', 'amandes', 'fruits a coque'] },
  { id: 'arachides', words: ['arachide', 'cacahuete', 'cacahuetes', 'kakaouia'] },
]
// Mots qui annoncent qu'on NE veut PAS un ingrédient : "sans gluten", "bla gluten", "بدون غلوتين"
const WITHOUT = ['sans', 'pas de', 'bla', 'bidoun', 'blech', 'بدون', 'بلا', 'allergique', 'allergie', 'hassessiya', 'حساسيه']

// Distance de Levenshtein : nombre minimum de lettres à ajouter / supprimer / remplacer
export function levenshtein(a, b) {
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0]
    prev[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j]
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1))
      diag = tmp
    }
  }
  return prev[b.length]
}

// Un mot du lexique est-il dans la phrase ? Exact pour les mots courts, 1 faute permise dès 5 lettres
function contains(text, tokens, word) {
  const w = normalize(word)
  if (w.includes(' ')) return text.includes(w)
  return tokens.some((t) => t === w || (w.length >= 5 && t.length >= 4 && levenshtein(t, w) <= 1))
}

// "fama couscous bla gluten ?" -> { foods: ['couscous'], without: ['gluten'] }
export function extractEntities(message) {
  const text = normalize(message)
  const tokens = text.split(' ')
  const without = []
  const negIdx = WITHOUT.map((w) => text.indexOf(normalize(w))).filter((i) => i >= 0)
  for (const a of ALLERGENS) {
    const word = a.words.map((w) => normalize(w)).find((w) => contains(text, tokens, w))
    if (!word) continue
    const at = text.indexOf(word)
    // allergène précédé (pas trop loin) d'un mot de négation -> à exclure
    if (negIdx.some((i) => i <= at && at - i <= 25)) without.push(a.id)
  }
  const foods = FOODS
    .filter((f) => f.words.some((w) => contains(text, tokens, w)))
    // "sans poisson" : poisson est un allergène exclu, pas un plat recherché
    .filter((f) => !(without.includes(f.id)))
    .map((f) => f.id)
  return { foods, without }
}

// L'offre correspond-elle à ce qu'on cherche ?
export function offerMatches(offer, { foods = [], without = [] }) {
  if (without.some((a) => offer.allergens.includes(a))) return false
  if (!foods.length) return true
  const hay = normalize(`${offer.title} ${offer.category} ${offer.desc || ''} ${offer.tags.join(' ')}`)
  return foods.some((id) => {
    const f = FOODS.find((x) => x.id === id)
    return (f.tag && offer.tags.includes(f.tag)) || (f.match || []).some((m) => hay.includes(normalize(m)))
  })
}
