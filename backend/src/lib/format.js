// Petites fonctions de mise en forme partagées par toutes les routes.
// Les réponses de l'API reprennent les noms de champs du mockData.js du front,
// pour que les pages d'Eya passent du mock aux vraies données sans tout réécrire.

const TZ = 'Africa/Tunis'
const timeFmt = new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })
const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }) // donne AAAA-MM-JJ

// 2026-12-01T20:30:00Z -> "21h30" (heure de Tunis)
export const hour = (d) => timeFmt.format(new Date(d)).replace(':', 'h')

// Créneau de retrait : "21h30 – 22h30"
export const slot = (start, end) => `${hour(start)} – ${hour(end)}`

// "Aujourd'hui, 18h40" / "Hier, 19h10" / "Il y a 3 jours"
export function relativeDate(d) {
  if (!d) return '—'
  const day = (x) => Date.parse(dayFmt.format(new Date(x)) + 'T00:00:00Z')
  const diff = Math.round((day(Date.now()) - day(d)) / 86400000)
  if (diff <= 0) return `Aujourd'hui, ${hour(d)}`
  if (diff === 1) return `Hier, ${hour(d)}`
  return `Il y a ${diff} jours`
}

// 0.62 -> "0,6 km"
export const formatKm = (v) => (v == null ? null : `${Number(v).toFixed(1).replace('.', ',')} km`)

// "Sami", "Ben Ali" -> "Sami B."
export const shortName = (first, last) => `${first} ${last ? `${last[0]}.` : ''}`.trim()

// Numéro tunisien -> format international "+21620123482"
export function normalizePhone(phone) {
  let digits = String(phone || '').replace(/\D/g, '')
  if (digits.startsWith('00')) digits = digits.slice(2)
  if (digits.length === 8) digits = `216${digits}`
  return digits ? `+${digits}` : null
}

// Les 8 derniers chiffres : sert à retrouver un compte quel que soit le format saisi
export const last8 = (phone) => String(phone || '').replace(/\D/g, '').slice(-8)

// "+21620123482" -> "+216 •• ••• 482" (pour les restaurants : ils n'ont pas besoin du numéro)
export function maskPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '')
  return digits.length < 3 ? '—' : `+216 •• ••• ${digits.slice(-3)}`
}

// Libellés affichés par le front (le mock utilise des mots accentués)
export const RESERVATION_LABELS = {
  en_attente: 'en attente',
  confirmee: 'confirmée',
  retiree: 'retirée',
  expiree: 'expirée',
  annulee: 'annulée',
}

export const OFFER_LABELS = {
  ouverte: 'ouverte',
  ecoulee: 'écoulée',
  expiree: 'expirée',
  retiree: 'retirée',
}

export const CANAL_LABELS = { site: 'Site', sms: 'SMS' }

// Adresse du serveur, pour construire l'URL complète des photos
export const baseUrl = (req) => `${req.protocol}://${req.get('host')}`
