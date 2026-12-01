// Textes des SMS, en français et en arabe (selon la langue choisie par le bénéficiaire)
import { slot } from '../lib/format.js'

const T = {
  fr: {
    proposition: (o, m) =>
      `Glean : ${o.portions_left} portion(s) gratuite(s) « ${o.title} » chez ${o.restaurant}, retrait ${slot(o.pickup_start, o.pickup_end)}. Répondez OUI dans les ${m} min pour réserver.`,
    relance: (o, m) =>
      `Glean (rappel) : il reste ${o.portions_left} portion(s) « ${o.title} » chez ${o.restaurant}. Répondez OUI dans les ${m} min, sinon la proposition expire.`,
    code: (o, code) =>
      `Réservé ! Code de retrait : ${code}. À présenter chez ${o.restaurant} entre ${slot(o.pickup_start, o.pickup_end)}.`,
    termine: () => 'Offre terminée, merci de votre réponse.',
    limite: () => "Vous avez atteint votre limite de repas pour aujourd'hui. À demain sur Glean !",
    expiree: () => 'Cette proposition a expiré. Vous recevrez la prochaine offre près de chez vous.',
    aucune: () => "Glean : aucune proposition en cours pour vous. Vous recevrez un SMS dès qu'une offre est publiée près de chez vous.",
    aide: () => 'Glean : répondez OUI pour réserver la proposition en cours, ou STOP pour ne plus recevoir de SMS.',
    stop: () => 'Glean : vous ne recevrez plus de SMS. Vous pouvez les réactiver depuis votre profil.',
    annulation: (o) => `Glean : désolé, l'offre « ${o.title} » chez ${o.restaurant} a été annulée. Votre réservation est annulée.`,
  },
  ar: {
    proposition: (o, m) =>
      `غلين: ${o.portions_left} حصة مجانية «${o.title}» عند ${o.restaurant}، الاستلام ${slot(o.pickup_start, o.pickup_end)}. أرسل OUI خلال ${m} دقيقة للحجز.`,
    relance: (o, m) =>
      `غلين (تذكير): بقيت ${o.portions_left} حصة «${o.title}» عند ${o.restaurant}. أرسل OUI خلال ${m} دقيقة وإلا ينتهي العرض.`,
    code: (o, code) =>
      `تم الحجز! رمز الاستلام: ${code}. قدّمه عند ${o.restaurant} بين ${slot(o.pickup_start, o.pickup_end)}.`,
    termine: () => 'انتهى العرض، شكرا على ردك.',
    limite: () => 'وصلت إلى الحد اليومي للوجبات. إلى الغد على غلين!',
    expiree: () => 'انتهت صلاحية هذا العرض. ستصلك العروض القادمة القريبة منك.',
    aucune: () => 'غلين: لا يوجد عرض حاليا. ستصلك رسالة عند نشر عرض قريب منك.',
    aide: () => 'غلين: أرسل OUI لحجز العرض الحالي، أو STOP لإيقاف الرسائل.',
    stop: () => 'غلين: لن تصلك رسائل بعد الآن. يمكنك إعادة تفعيلها من حسابك.',
    annulation: (o) => `غلين: نعتذر، تم إلغاء العرض «${o.title}» عند ${o.restaurant}. تم إلغاء حجزك.`,
  },
}

// msg('ar', 'code', offre, 'GL-1234')
export function msg(lang, key, ...args) {
  return (T[lang] || T.fr)[key](...args)
}
