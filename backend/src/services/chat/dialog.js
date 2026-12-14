// LE CERVEAU DE LA CONVERSATION
//
//   message ─► (1) une confirmation est-elle attendue ? ("oui" / "non" après "annuler")
//           ─► (2) modèle d'intentions + entités (plat, allergènes)
//           ─► (3) décision :
//                  confiance ≥ seuil           -> on exécute l'intention
//                  un plat est cité            -> recherche de repas
//                  proche d'une question FAQ   -> réponse de la FAQ
//                  sinon                       -> on demande une précision (2 boutons)
//           ─► (4) réponse + boutons, et le message est noté dans chat_log
//
// Les actions passent par les MÊMES fonctions que le site (stock atomique, limite du jour…) :
// le chatbot ne peut rien faire qu'un bénéficiaire ne puisse faire lui-même.
import pool from '../../db.js'
import { OFFER_SELECT, toOffer, userPosition } from '../offers.js'
import { cancelReservation, countToday, ReservationError } from '../reservations.js'
import { proposeNext } from '../smsFlow.js'
import { slot } from '../../lib/format.js'
import { encode } from './encoder.js'
import { hasArabic, normalize } from './normalize.js'
import { loadChatModel, featurize, scores } from './model.js'
import { extractEntities, offerMatches, FOODS } from './entities.js'
import { searchFaq } from './faq.js'

export const INTENT_LABELS = {
  salutation: { fr: 'Dire bonjour', ar: 'تحية' },
  remerciement: { fr: 'Merci / au revoir', ar: 'شكرا / مع السلامة' },
  trouver_repas: { fr: 'Trouver un repas', ar: 'نلقى وجبة' },
  mon_code: { fr: 'Mon code de retrait', ar: 'رمز الاستلام متاعي' },
  annuler: { fr: 'Annuler une réservation', ar: 'إلغاء حجز' },
  quota: { fr: "Mes repas restants aujourd'hui", ar: 'الوجبات المتبقية اليوم' },
  question: { fr: 'Une question sur Glean', ar: 'سؤال على غلين' },
}

const YES = new Set(['oui', 'ouii', 'wi', 'ey', 'eyh', 'ih', 'yes', 'ok', 'd accord', 'daccord', 'confirmer', 'نعم', 'ايه', 'اي', 'باهي', 'behi'])
const NO = new Set(['non', 'no', 'le', 'la', 'lé', 'annuler pas', 'لا', 'لالا', 'nn'])

// Mémoire courte de la conversation : ce qu'on attend de chaque bénéficiaire (5 min max)
const pending = new Map()
const remember = (userId, state) => pending.set(userId, { ...state, until: Date.now() + 5 * 60_000 })
function recall(userId) {
  const s = pending.get(userId)
  if (s && s.until > Date.now()) return s
  pending.delete(userId)
  return null
}

const menu = (lang) => ['trouver_repas', 'mon_code', 'annuler', 'quota'].map((id) => ({ label: INTENT_LABELS[id][lang], action: { type: 'intent', intent: id } }))
const t = (lang, fr, ar) => (lang === 'ar' ? ar : fr)

// ---------- Actions ----------

async function findMeals(ctx, entities) {
  const { userId, lang, base } = ctx
  const [lat, lng] = await userPosition(userId)
  const { rows } = await pool.query(
    `${OFFER_SELECT} WHERE o.status = 'ouverte' AND o.pickup_end > NOW() ORDER BY distance NULLS LAST, o.pickup_start`,
    [lat, lng]
  )
  const offers = rows.map((r) => toOffer(r, base))
  const wanted = offers.filter((o) => offerMatches(o, entities))
  const free = wanted.filter((o) => o.qty > 0).slice(0, 3)
  const what = [
    ...entities.foods.map((id) => { const f = FOODS.find((x) => x.id === id); return lang === 'ar' ? f.ar : f.say }),
    ...entities.without.map((a) => t(lang, `sans ${a}`, `بدون ${a}`)),
  ].join(', ')
  if (free.length) {
    return {
      text: t(lang,
        `${what ? `Pour « ${what} », j'ai` : "J'ai"} trouvé ${free.length} repas disponible${free.length > 1 ? 's' : ''}, du plus proche au plus loin :`,
        `${what ? `بالنسبة لـ«${what}» ` : ''}لقيت ${free.length === 1 ? 'وجبة متوفرة' : `${free.length} وجبات متوفرة`}، من الأقرب إلى الأبعد:`),
      offers: free,
    }
  }
  const waiting = wanted.filter((o) => o.held > 0)
  if (waiting.length) {
    return {
      text: t(lang,
        `Les repas${what ? ` « ${what} »` : ''} encore disponibles sont en cours de proposition par SMS. Un repas non confirmé sous 30 min est remis en ligne : réessayez dans quelques minutes.`,
        'الوجبات المتبقية معروضة حاليا بالرسائل. إذا لم يتم تأكيدها خلال 30 دقيقة ترجع للموقع: حاول بعد دقائق.'),
    }
  }
  // Autres repas : JAMAIS un repas qui contient un allergène que la personne a exclu
  const others = offers.filter((o) => o.qty > 0 && offerMatches(o, { without: entities.without })).slice(0, 3)
  const safe = entities.without.length ? t(lang, ` (${entities.without.map((a) => `sans ${a}`).join(', ')})`, '') : ''
  return {
    text: what
      ? t(lang, `Pas de repas « ${what} » disponible pour le moment.${others.length ? ` Voici d'autres repas près de vous${safe} :` : ''}`,
        `لا توجد وجبة «${what}» حاليا.${others.length ? ' هذه وجبات أخرى قريبة منك:' : ''}`)
      : t(lang, "Il n'y a aucun repas disponible pour le moment. Les restaurants publient surtout en fin de journée : revenez plus tard !",
        'لا توجد وجبات متوفرة حاليا. المطاعم تنشر عادة في آخر النهار: ارجع لاحقا!'),
    offers: what ? others : [],
  }
}

async function activeReservations(userId) {
  const { rows } = await pool.query(
    `SELECT r.id, r.status, r.pickup_code, r.expires_at, o.title, o.pickup_start, o.pickup_end, rs.name AS restaurant
       FROM reservations r
       JOIN offers o ON o.id = r.offer_id
       JOIN restaurants rs ON rs.user_id = o.restaurant_id
      WHERE r.beneficiary_id = $1 AND r.status IN ('confirmee', 'en_attente')
      ORDER BY r.created_at DESC`,
    [userId]
  )
  return rows
}

async function myCodes({ userId, lang }) {
  const list = await activeReservations(userId)
  const confirmed = list.filter((r) => r.status === 'confirmee')
  const proposals = list.filter((r) => r.status === 'en_attente')
  if (!list.length) {
    return { text: t(lang, "Vous n'avez aucune réservation en cours.", 'ليس لديك أي حجز حاليا.'), buttons: [{ label: INTENT_LABELS.trouver_repas[lang], action: { type: 'intent', intent: 'trouver_repas' } }] }
  }
  const lines = confirmed.map((r) => t(lang,
    `• ${r.pickup_code} : « ${r.title} » chez ${r.restaurant}, ${slot(r.pickup_start, r.pickup_end)}`,
    `• ${r.pickup_code} : «${r.title}» عند ${r.restaurant}، ${slot(r.pickup_start, r.pickup_end)}`))
  for (const r of proposals) {
    const min = Math.max(0, Math.ceil((new Date(r.expires_at) - Date.now()) / 60000))
    lines.push(t(lang, `• Proposition SMS : « ${r.title} » chez ${r.restaurant}, répondez OUI au SMS (encore ${min} min)`,
      `• عرض بالرسالة: «${r.title}» عند ${r.restaurant}، أرسل OUI (بقي ${min} دقيقة)`))
  }
  return {
    text: `${confirmed.length ? t(lang, 'Vos codes de retrait (à montrer au restaurant) :', 'رموز الاستلام متاعك (قدّمها للمطعم):') : ''}\n${lines.join('\n')}`.trim(),
    buttons: [{ label: t(lang, 'Mes réservations', 'حجوزاتي'), href: 'mes-reservations.html' }],
  }
}

async function askCancel(ctx, reservationId = null) {
  const { userId, lang } = ctx
  const list = await activeReservations(userId)
  if (!list.length) return { text: t(lang, "Vous n'avez aucune réservation à annuler.", 'ليس لديك حجز لإلغائه.') }
  const target = reservationId ? list.find((r) => r.id === reservationId) : list.length === 1 ? list[0] : null
  if (!target) {
    return {
      text: t(lang, 'Quelle réservation voulez-vous annuler ?', 'أي حجز تحب تلغي؟'),
      buttons: list.map((r) => ({ label: `${r.title} (${r.restaurant})`, action: { type: 'cancel', id: r.id } })),
    }
  }
  remember(userId, { awaiting: 'confirm_cancel', reservationId: target.id })
  return {
    text: t(lang, `Annuler « ${target.title} » chez ${target.restaurant} ? Le repas sera proposé à quelqu'un d'autre.`,
      `نلغي «${target.title}» عند ${target.restaurant}؟ الوجبة باش تتعطى لشخص آخر.`),
    buttons: [
      { label: t(lang, 'Oui, annuler', 'نعم، ألغِ'), action: { type: 'confirm_cancel', id: target.id } },
      { label: t(lang, 'Non, garder', 'لا، خليه'), action: { type: 'keep' } },
    ],
  }
}

async function doCancel({ userId, lang }, reservationId) {
  pending.delete(userId)
  try {
    const result = await cancelReservation({ beneficiaryId: userId, reservationId })
    if (result.released === 'hold') await proposeNext(result.offerId, 1)
    return { text: t(lang, "C'est annulé. Merci : le repas va pouvoir profiter à quelqu'un d'autre.", 'تم الإلغاء. شكرا، الوجبة باش يستفاد منها شخص آخر.') }
  } catch (err) {
    if (err instanceof ReservationError) return { text: err.message }
    throw err
  }
}

async function myQuota({ userId, lang }) {
  const { rows } = await pool.query('SELECT daily_limit FROM beneficiaries WHERE user_id = $1', [userId])
  const limit = rows[0]?.daily_limit ?? 2
  const used = await countToday(pool, userId)
  const left = Math.max(0, limit - used)
  return {
    text: left
      ? t(lang, `Vous avez réservé ${used} repas aujourd'hui sur ${limit}. Il vous en reste ${left}.`, `حجزت ${used} من ${limit} وجبات اليوم. بقيت لك ${left}.`)
      : t(lang, `Vous avez atteint votre limite de ${limit} repas pour aujourd'hui. Elle se remet à zéro à minuit.`, `وصلت للحد اليومي (${limit} وجبات). يتجدد على منتصف الليل.`),
    buttons: left ? [{ label: INTENT_LABELS.trouver_repas[lang], action: { type: 'intent', intent: 'trouver_repas' } }] : [],
  }
}

function faqAnswer(lang, hit) {
  return { text: hit.entry[lang] || hit.entry.fr, faq: hit.entry.id }
}

async function runIntent(intent, ctx, entities, embedding) {
  const { lang, firstName } = ctx
  switch (intent) {
    case 'salutation':
      return { text: t(lang, `Bonjour ${firstName} ! Je peux vous trouver un repas, redonner votre code, annuler une réservation ou répondre à vos questions.`,
        `عسلامة ${firstName}! نجم نلقالك وجبة، نعطيك الرمز متاعك، نلغي حجز ولا نجاوب على أسئلتك.`), buttons: menu(lang) }
    case 'remerciement':
      return { text: t(lang, 'Avec plaisir ! Bon appétit et à bientôt sur Glean.', 'بكل سرور! بالشفاء ونتلاقاو قريب في غلين.') }
    case 'trouver_repas': return findMeals(ctx, entities)
    case 'mon_code': return myCodes(ctx)
    case 'annuler': return askCancel(ctx)
    case 'quota': return myQuota(ctx)
    case 'question': {
      const hit = await searchFaq(null, embedding)
      return faqAnswer(lang, hit)
    }
    default: return { text: '…' }
  }
}

// Note le message dans chat_log (pour l'admin et l'apprentissage actif)
async function log(userId, message, source, decision) {
  await pool.query(
    `INSERT INTO chat_log (user_id, message, intent, confidence, handled_as, faq_id, source)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [userId, message, decision.intent || null, decision.confidence ?? null, decision.handledAs, decision.faq || null, source]
  ).catch((err) => console.error('chat_log :', err.message))
}

// ---------- Point d'entrée ----------
// message : texte tapé ; action : bouton cliqué ({ type: 'intent' | 'cancel' | 'confirm_cancel' | 'keep', … })
// source : 'texte' (tapé) ou 'voix' (message vocal transcrit par Whisper)
export async function chat({ userId, firstName, lang: profileLang, message = '', action = null, base = '', source = 'texte' }) {
  const text = String(message || '').trim().slice(0, 300)
  const lang = text ? (hasArabic(text) ? 'ar' : 'fr') : profileLang === 'ar' ? 'ar' : 'fr'
  const ctx = { userId, firstName, lang, base }

  // Boutons : pas besoin du modèle
  if (action) {
    if (action.type === 'intent' && INTENT_LABELS[action.intent]) return { ...(await runIntent(action.intent, ctx, { foods: [], without: [] })), intent: action.intent }
    if (action.type === 'cancel') return askCancel(ctx, Number(action.id))
    if (action.type === 'confirm_cancel') return doCancel(ctx, Number(action.id))
    if (action.type === 'keep') { pending.delete(userId); return { text: t(lang, "D'accord, votre réservation est gardée.", 'باهي، الحجز متاعك محفوظ.') } }
  }
  if (!text) return { text: t(lang, 'Écrivez votre message.', 'اكتب رسالتك.'), buttons: menu(lang) }

  // (1) Réponse à une confirmation en attente ("oui" / "non")
  const state = recall(userId)
  const word = normalize(text)
  if (state?.awaiting === 'confirm_cancel') {
    if (YES.has(word)) { await log(userId, text, source, { handledAs: 'confirmation', intent: 'annuler' }); return doCancel(ctx, state.reservationId) }
    if (NO.has(word)) { pending.delete(userId); await log(userId, text, source, { handledAs: 'confirmation' }); return { text: t(lang, "D'accord, votre réservation est gardée.", 'باهي، الحجز متاعك محفوظ.') } }
  }

  // (2) Modèle d'intentions + entités
  const model = loadChatModel()
  if (!model) return { text: t(lang, "L'assistant n'est pas encore entraîné (npm run chat:train).", 'المساعد غير جاهز بعد.') }
  const embedding = await encode(text)
  const ranked = scores(model, featurize(model, embedding, text))
  const top = ranked[0]
  const entities = extractEntities(text)
  const base_ = { intent: top.id, confidence: Number(top.prob.toFixed(3)) }

  // (3) Décision
  let reply
  let handledAs
  if (top.prob >= model.threshold) {
    // Un plat cité l'emporte : "nheb couscous" = chercher un repas même si le modèle hésite
    const intent = entities.foods.length && ['question', 'salutation', 'remerciement'].includes(top.id) ? 'trouver_repas' : top.id
    reply = await runIntent(intent, ctx, entities, embedding)
    handledAs = intent === 'question' ? 'faq' : 'intent'
    base_.intent = intent
  } else if (entities.foods.length || entities.without.length) {
    reply = await findMeals(ctx, entities)
    handledAs = 'entite'
    base_.intent = 'trouver_repas'
  } else {
    const hit = await searchFaq(null, embedding)
    if (hit.score >= model.faqThreshold) {
      reply = faqAnswer(lang, hit)
      handledAs = 'faq'
    } else {
      // Pas sûr : on demande plutôt que de se tromper
      // les 2 intentions "utiles" les plus probables (pas bonjour / merci)
      const two = ranked.filter((r) => !['salutation', 'remerciement'].includes(r.id)).slice(0, 2)
      reply = {
        text: t(lang, "Je ne suis pas sûr d'avoir compris. Vous voulez :", 'ما فهمتش مليح. تحب:'),
        buttons: [...two.map((r) => ({ label: INTENT_LABELS[r.id][lang], action: { type: 'intent', intent: r.id } })),
          { label: t(lang, 'Autre chose', 'حاجة أخرى'), action: { type: 'intent', intent: 'salutation' } }],
      }
      handledAs = 'clarification'
    }
  }
  await log(userId, text, source, { ...base_, handledAs, faq: reply.faq })
  return { ...reply, intent: base_.intent, confidence: base_.confidence, handledAs, entities }
}
