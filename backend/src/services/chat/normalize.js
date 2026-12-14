// NORMALISATION : mettre le texte sous une forme unique AVANT le modèle.
// "Réservation", "reservation" et "RESERVATION" doivent devenir la même chose.
// Le tunisien écrit en lettres latines utilise des chiffres pour des sons arabes
// (3 = ع, 7 = ح, 9 = ق, 5 = خ, 2 = ء) : on les remplace par des lettres proches.

const ARABIZI = [[/3/g, 'a'], [/7/g, 'h'], [/9/g, 'q'], [/5/g, 'kh'], [/2/g, '']]

export const hasArabic = (text) => /[؀-ۿ]/.test(text)

export function normalize(text) {
  let t = String(text || '').toLowerCase().trim()
  // Arabe : formes de alif unifiées, ta marbouta -> ha, alif maqsoura -> ya, sans voyelles (tashkeel)
  t = t.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[ً-ْـ]/g, '')
  // Latin : sans accents (é -> e), œ -> oe
  t = t.replace(/œ/g, 'oe').normalize('NFD').replace(/[̀-ͯ]/g, '')
  // Chiffres "arabizi" seulement à l'intérieur ou au bord d'un mot latin (on garde "2 repas", "GL-1234")
  t = t.replace(/[a-z]*[23579][a-z]+|[a-z]+[23579][a-z]*/g, (w) => ARABIZI.reduce((s, [re, r]) => s.replace(re, r), w))
  // Ponctuation -> espace, espaces multiples -> un seul
  t = t.replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim()
  return t
}
