import type { GuardLanguage } from './dto/check-page.dto';

type Template = (p: { brand: string | null; domain: string; official: string | null }) => {
  headline: string;
  explanation: string;
};

/** Fallback copy when the AI did not write one (rules-only verdicts, AI unavailable). */
const MESSAGES: Record<
  'block' | 'warn_unverified' | 'warn_rules' | 'company_blocked',
  Record<GuardLanguage, Template>
> = {
  block: {
    'aeb-Latn': ({ brand, domain, official }) => ({
      headline: 'Rod belek!',
      explanation: brand
        ? `Hedhi mouch page ${brand}. El adresse ${domain} mouch mte3hom${official ? ` (el s7i7a: ${official})` : ''}. Ma tekteb chay houni.`
        : `El page hedhi ${domain} fiha 3alamet ta7ayol. Ma tekteb chay houni.`,
    }),
    fr: ({ brand, domain, official }) => ({
      headline: 'Attention !',
      explanation: brand
        ? `Cette page imite ${brand}, mais l'adresse ${domain} ne lui appartient pas${official ? ` (la vraie : ${official})` : ''}. N'écris rien ici.`
        : `Cette page (${domain}) présente des signes d'hameçonnage. N'écris rien ici.`,
    }),
    en: ({ brand, domain, official }) => ({
      headline: 'Stop!',
      explanation: brand
        ? `This page copies ${brand}, but ${domain} isn't theirs${official ? ` (the real one is ${official})` : ''}. Don't type anything here.`
        : `This page (${domain}) shows signs of phishing. Don't type anything here.`,
    }),
    ar: ({ brand, domain, official }) => ({
      headline: 'انتبه!',
      explanation: brand
        ? `هذه الصفحة تقلّد ${brand} لكن العنوان ${domain} لا ينتمي إليها${official ? ` (العنوان الصحيح: ${official})` : ''}. لا تكتب شيئًا هنا.`
        : `هذه الصفحة (${domain}) تحمل علامات تصيّد. لا تكتب شيئًا هنا.`,
    }),
  },
  warn_unverified: {
    'aeb-Latn': ({ domain }) => ({
      headline: 'Ma najjamtech nt2akked',
      explanation: `Ma najjamtech nverifi ${domain} tawa. Ken mouch mte3 el banque wala el service elli ta3rfou, ma tekteb chay.`,
    }),
    fr: ({ domain }) => ({
      headline: 'Vérification impossible',
      explanation: `Je n'ai pas pu vérifier ${domain}. Si ce n'est pas l'adresse que tu connais, n'écris rien.`,
    }),
    en: ({ domain }) => ({
      headline: "Couldn't verify this page",
      explanation: `I couldn't check ${domain} right now. If it isn't an address you know, don't type anything.`,
    }),
    ar: ({ domain }) => ({
      headline: 'تعذّر التحقق',
      explanation: `لم أتمكن من التحقق من ${domain}. إن لم يكن العنوان الذي تعرفه فلا تكتب شيئًا.`,
    }),
  },
  warn_rules: {
    'aeb-Latn': ({ domain }) => ({
      headline: 'Rod belek',
      explanation: `${domain} fih 7ajet ghrib. Thabbet fel adresse 9bal ma tekteb.`,
    }),
    fr: ({ domain }) => ({
      headline: 'Prudence',
      explanation: `${domain} présente des signes suspects. Vérifie l'adresse avant d'écrire.`,
    }),
    en: ({ domain }) => ({
      headline: 'Be careful',
      explanation: `${domain} looks unusual. Check the address before typing.`,
    }),
    ar: ({ domain }) => ({
      headline: 'احذر',
      explanation: `${domain} يحمل علامات مريبة. تحقّق من العنوان قبل الكتابة.`,
    }),
  },
  // `brand` carries the company name here.
  company_blocked: {
    'aeb-Latn': ({ brand, domain }) => ({
      headline: 'Mamnou3 houni',
      explanation: `${brand ?? 'Charektek'} ma t7ebech tekteb mot de passe wala code 3la ${domain}. Ken t7eb testa3mlou, kallem el équipe informatique.`,
    }),
    fr: ({ brand, domain }) => ({
      headline: 'Site non autorisé',
      explanation: `${brand ?? 'Votre entreprise'} n'autorise pas la saisie d'identifiants sur ${domain}. Pour un besoin réel, contactez votre équipe informatique.`,
    }),
    en: ({ brand, domain }) => ({
      headline: 'Site not allowed',
      explanation: `${brand ?? 'Your company'} doesn't allow entering credentials on ${domain}. If you need it, contact your IT team.`,
    }),
    ar: ({ brand, domain }) => ({
      headline: 'موقع غير مسموح به',
      explanation: `${brand ?? 'شركتك'} لا تسمح بإدخال بيانات الدخول على ${domain}. إن احتجت إليه فاتصل بفريق الإعلامية.`,
    }),
  },
};

export function buildGuardMessage(
  kind: keyof typeof MESSAGES,
  language: GuardLanguage,
  params: { brand: string | null; domain: string; official: string | null }
) {
  return MESSAGES[kind][language](params);
}
