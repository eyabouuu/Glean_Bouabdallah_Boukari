// Accès au modèle CLIP (partagé par le site ET par les scripts d'entraînement ml/).
// Une seule passe du modèle donne :
//   - l'embedding de l'image (512 nombres)  -> utilisé par NOTRE classifieur entraîné
//   - les probabilités pour chaque phrase   -> classification "zero-shot"
// IMPORTANT : le pré-traitement de l'image est ici et nulle part ailleurs, pour que l'image vue
// pendant l'entraînement et l'image vue sur le site soient traitées exactement pareil.
import path from 'node:path'
import sharp from 'sharp'
import { AutoTokenizer, AutoProcessor, CLIPModel, RawImage, env } from '@huggingface/transformers'

env.cacheDir = path.join(import.meta.dirname, '..', '..', '.cache', 'models')
export const MODEL_ID = 'Xenova/clip-vit-base-patch32'

let loading = null

// Charge le tokenizer (texte -> nombres), le processeur d'image et le modèle (une seule fois)
export function loadClip() {
  if (!loading) {
    loading = Promise.all([
      AutoTokenizer.from_pretrained(MODEL_ID),
      AutoProcessor.from_pretrained(MODEL_ID),
      // fp32 : pleine précision. La version 'q8' (4x plus légère) a été testée : moins juste.
      CLIPModel.from_pretrained(MODEL_ID, { dtype: 'fp32' }),
    ]).then(([tokenizer, processor, model]) => ({ tokenizer, processor, model }))
      .catch((err) => { loading = null; throw err })
  }
  return loading
}

// Pré-traitement commun : bon sens (EXIF) + 448 px max, en JPEG
export async function prepareImage(buffer) {
  return sharp(buffer, { failOn: 'error' })
    .rotate()
    .resize(448, 448, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 90 })
    .toBuffer()
}

const softmax = (z) => {
  const m = Math.max(...z)
  const e = z.map((v) => Math.exp(v - m))
  const s = e.reduce((a, c) => a + c, 0)
  return e.map((v) => v / s)
}

// Analyse une image avec CLIP.
// prompts : phrases décrivant les classes possibles (ex. "couscous", "a car")
// Renvoie { embedding: number[512] (longueur 1), probs: number[] (une par phrase, total 1) }
export async function runClip(buffer, prompts = ['food']) {
  const { tokenizer, processor, model } = await loadClip()
  const image = await RawImage.fromBlob(new Blob([await prepareImage(buffer)]))
  const textInputs = tokenizer(prompts.map((p) => `a photo of ${p}`), { padding: true, truncation: true })
  const imageInputs = await processor(image)
  const out = await model({ ...textInputs, ...imageInputs })

  const raw = Array.from(out.image_embeds.data)
  const norm = Math.sqrt(raw.reduce((s, x) => s + x * x, 0))
  return {
    embedding: raw.map((x) => x / norm),
    probs: softmax(Array.from(out.logits_per_image.data)),
  }
}
