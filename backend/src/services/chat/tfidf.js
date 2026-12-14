// TF-IDF SUR DES MORCEAUX DE LETTRES (n-grammes de caractères)
// "nheb" -> " nh", "nhe", "heb", "eb ", " nhe", "nheb", "heb " …
// Avantage : une faute de frappe ("couscou", "kouskous") garde beaucoup de morceaux en commun
// avec le bon mot. C'est le complément de l'encodeur e5, qui comprend le sens mais connaît mal
// le tunisien écrit en lettres latines.
//   TF  = combien de fois le morceau apparaît dans la phrase
//   IDF = log(N / nombre de phrases qui contiennent ce morceau) : un morceau présent partout
//         (" de ") compte peu, un morceau rare et typique ("cod") compte beaucoup.

export function ngrams(text, sizes = [3, 4]) {
  const out = []
  for (const word of text.split(' ')) {
    const w = ` ${word} `
    for (const n of sizes) for (let i = 0; i + n <= w.length; i++) out.push(w.slice(i, i + n))
  }
  return out
}

// Construit le vocabulaire sur les phrases d'ENTRAÎNEMENT seulement
export function fitTfidf(texts, { minDf = 2, maxFeatures = 1500 } = {}) {
  const df = new Map()
  for (const t of texts) for (const g of new Set(ngrams(t))) df.set(g, (df.get(g) || 0) + 1)
  const kept = [...df].filter(([, c]) => c >= minDf).sort((a, b) => b[1] - a[1]).slice(0, maxFeatures)
  const N = texts.length
  return {
    vocab: Object.fromEntries(kept.map(([g], i) => [g, i])),
    idf: kept.map(([, c]) => Math.log((1 + N) / (1 + c)) + 1),
  }
}

// Phrase -> vecteur TF-IDF de longueur fixe (taille du vocabulaire), de norme 1
export function tfidfVector(tf, text) {
  const v = new Array(tf.idf.length).fill(0)
  for (const g of ngrams(text)) {
    const i = tf.vocab[g]
    if (i !== undefined) v[i] += 1
  }
  for (let i = 0; i < v.length; i++) if (v[i]) v[i] *= tf.idf[i]
  const norm = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1
  return v.map((x) => x / norm)
}
