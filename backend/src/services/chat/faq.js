// FAQ SÉMANTIQUE (recherche par le sens, sans génération de texte)
// Chaque question de ml/chat/faq.json est transformée en vecteur e5 une seule fois.
// Pour un message, on prend la question la plus proche (similarité cosinus) et on renvoie
// SA réponse, écrite à la main. Le chatbot ne peut donc jamais inventer une réponse.
import fs from 'node:fs'
import path from 'node:path'
import { encode } from './encoder.js'
import { CHAT_DIR } from './model.js'

export const cosine = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0)   // vecteurs de norme 1

let index = null
export function loadFaq() {
  if (!index) {
    const { faq } = JSON.parse(fs.readFileSync(path.join(CHAT_DIR, 'faq.json'), 'utf8'))
    const questions = faq.flatMap((entry) => entry.questions.map((q) => ({ entry, q })))
    index = encode(questions.map((x) => x.q))
      .then((vectors) => questions.map((x, i) => ({ ...x, vector: vectors[i] })))
      .catch((err) => { index = null; throw err })
  }
  return index
}

// -> { entry, score, question } : la réponse de la FAQ la plus proche du message
export async function searchFaq(text, embedding = null) {
  const items = await loadFaq()
  const v = embedding || await encode(text)
  let best = null
  for (const it of items) {
    const score = cosine(v, it.vector)
    if (!best || score > best.score) best = { entry: it.entry, score, question: it.q }
  }
  return best
}
