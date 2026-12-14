// Textes des SMS, en français et en arabe (selon la langue choisie par le bénéficiaire)
// Une proposition = 1 repas mis de côté pour CETTE personne pendant 30 min.
import { slot } from '../lib/format.js'

const T = {
  fr: {
    proposition: (o, m) =>
      `Glean : 1 repas gratuit « ${o.title} » est réservé pour vous chez ${o.restaurant}, retrait ${slot(o.pickup_start, o.pickup_end)}. Répondez OUI pour le prendre ou NON pour le laisser (${m} min).`,
    code: (o, code) =>
      `Réservé ! Code de retrait : ${code}. À présenter chez ${o.restaurant} entre ${slot(o.pickup_start, o.pickup_end)}.`,
    refus: () => "Glean : c'est noté, le repas est proposé à quelqu'un d'autre. Merci !",
    termine: () => 'Offre terminée, merci de votre réponse.',
    limite: () => "Vous avez atteint votre limite de repas pour aujourd'hui. Le repas est proposé à quelqu'un d'autre. À demain sur Glean !",
    expiree: () => "Cette proposition a expiré : le repas a été proposé à quelqu'un d'autre. Vous recevrez la prochaine offre près de chez vous.",
    aucune: () => "Glean : aucune proposition en cours pour vous. Vous recevrez un SMS dès qu'une offre est publiée près de chez vous.",
    aide: () => 'Glean : répondez OUI pour prendre le repas proposé, NON pour le laisser à quelqu’un d’autre, ou STOP pour ne plus recevoir de SMS.',
    stop: () => 'Glean : vous ne recevrez plus de SMS. Vous pouvez les réactiver depuis votre profil.',
    annulation: (o) => `Glean : désolé, l'offre « ${o.title} » chez ${o.restaurant} a été annulée. Votre réservation est annulée.`,
  },
  ar: {
    proposition: (o, m) =>
      `غلين: وجبة مجانية «${o.title}» محجوزة لك عند ${o.restaurant}، الاستلام ${slot(o.pickup_start, o.pickup_end)}. أرسل OUI لأخذها أو NON لتركها (${m} دقيقة).`,
    code: (o, code) =>
      `تم الحجز! رمز الاستلام: ${code}. قدّمه عند ${o.restaurant} بين ${slot(o.pickup_start, o.pickup_end)}.`,
    refus: () => 'غلين: تم، ستُعرض الوجبة على شخص آخر. شكرا!',
    termine: () => 'انتهى العرض، شكرا على ردك.',
    limite: () => 'وصلت إلى الحد اليومي للوجبات، ستُعرض الوجبة على شخص آخر. إلى الغد على غلين!',
    expiree: () => 'انتهت صلاحية هذا العرض وعُرضت الوجبة على شخص آخر. ستصلك العروض القادمة القريبة منك.',
    aucune: () => 'غلين: لا يوجد عرض حاليا. ستصلك رسالة عند نشر عرض قريب منك.',
    aide: () => 'غلين: أرسل OUI لأخذ الوجبة، NON لتركها لشخص آخر، أو STOP لإيقاف الرسائل.',
    stop: () => 'غلين: لن تصلك رسائل بعد الآن. يمكنك إعادة تفعيلها من حسابك.',
    annulation: (o) => `غلين: نعتذر، تم إلغاء العرض «${o.title}» عند ${o.restaurant}. تم إلغاء حجزك.`,
  },
}

// msg('ar', 'code', offre, 'GL-1234')
export function msg(lang, key, ...args) {
  return (T[lang] || T.fr)[key](...args)
}
