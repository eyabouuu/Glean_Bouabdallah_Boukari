// ENCODEUR DE PHRASES : multilingual-e5-small (pré-entraîné, figé, comme CLIP pour les photos)
// Une phrase -> un vecteur de 384 nombres. Deux phrases de même sens (même dans deux langues
// différentes) donnent des vecteurs proches. Notre classifieur est entraîné PAR-DESSUS.
import path from 'node:path'
import { pipeline, env } from '@huggingface/transformers'

env.cacheDir = path.join(import.meta.dirname, '..', '..', '..', '.cache', 'models')
export const ENCODER_ID = 'Xenova/multilingual-e5-small'

let loading = null
export function loadEncoder() {
  if (!loading) {
    // q8 : version quantifiée (118 Mo au lieu de 470 Mo), 4x plus légère
    loading = pipeline('feature-extraction', ENCODER_ID, { dtype: 'q8' })
      .catch((err) => { loading = null; throw err })
  }
  return loading
}

// e5 attend le préfixe "query: " ; moyenne des vecteurs des mots (mean pooling) puis norme 1
export async function encode(texts) {
  const extractor = await loadEncoder()
  const list = Array.isArray(texts) ? texts : [texts]
  const out = []
  for (let i = 0; i < list.length; i += 32) {        // par paquets de 32 phrases
    const batch = list.slice(i, i + 32).map((t) => `query: ${t}`)
    const t = await extractor(batch, { pooling: 'mean', normalize: true })
    out.push(...t.tolist())
  }
  return Array.isArray(texts) ? out : out[0]
}
