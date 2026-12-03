// Réception des fichiers envoyés au serveur :
//  - justificatifs d'inscription (PDF, JPG ou PNG, 5 Mo max) : PRIVÉS, lus seulement par l'admin
//  - photos des offres (JPG, PNG ou WEBP, 5 Mo max) : PUBLIQUES, affichées sur le site
import multer from 'multer'
import path from 'node:path'
import { mkdirSync } from 'node:fs'
import { randomUUID } from 'node:crypto'

// backend/uploads/..., quel que soit le dossier d'où on lance le serveur
export const UPLOAD_DIR = path.join(import.meta.dirname, '..', 'uploads', 'justificatifs')
export const OFFER_PHOTO_DIR = path.join(import.meta.dirname, '..', 'uploads', 'offres')
mkdirSync(UPLOAD_DIR, { recursive: true })
mkdirSync(OFFER_PHOTO_DIR, { recursive: true })

const MAX_SIZE = 5 * 1024 * 1024

function makeUploader(dir, allowed, field) {
  return multer({
    storage: multer.diskStorage({
      destination: dir,
      // Nom aléatoire : on ne garde jamais le nom choisi par l'utilisateur sur le disque
      filename: (req, file, cb) => cb(null, randomUUID() + allowed[file.mimetype]),
    }),
    limits: { fileSize: MAX_SIZE },
    fileFilter: (req, file, cb) => {
      if (allowed[file.mimetype]) cb(null, true)
      else cb(new multer.MulterError('LIMIT_UNEXPECTED_FILE', field))
    },
  })
}

export const uploadProof = makeUploader(UPLOAD_DIR, {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
}, 'proofFile')

export const uploadOfferPhoto = makeUploader(OFFER_PHOTO_DIR, {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
}, 'photo')

// Photo envoyée seulement pour être ANALYSÉE par l'IA : gardée en mémoire, jamais écrite sur le disque
export const uploadPhotoForAnalysis = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_SIZE },
  fileFilter: (req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) cb(null, true)
    else cb(new multer.MulterError('LIMIT_UNEXPECTED_FILE', 'photo'))
  },
})
