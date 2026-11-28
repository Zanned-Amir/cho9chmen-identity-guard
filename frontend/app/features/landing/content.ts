/** Landing copy in one place, so it can move to i18n without touching the components. */

export const LANDING_NAV = [
  { id: "features", label: "Fonctionnalités" },
  { id: "how-it-works", label: "Comment ça marche" },
  { id: "business", label: "Entreprises" },
  { id: "pricing", label: "Tarifs" },
  { id: "faq", label: "FAQ" },
] as const;

export const HERO = {
  eyebrow: "Pare-feu d'identifiants",
  titleStart: "Vos mots de passe ne tombent plus",
  titleAccent: "dans le piège.",
  subtitle:
    "Un SMS, un lien, une copie parfaite de la page de votre banque. Au moment où vous cliquez dans le champ mot de passe, Cho9chmen vérifie la page, bloque la saisie si c'est une copie et vous explique pourquoi, en tounsi, en français ou en anglais.",
  slogan: "مع الشقشمان تحس بالامان",
  primaryCta: "Installer l'extension",
  secondaryCta: "Voir comment ça marche",
  promises: ["Rien de ce que vous tapez ne sort de votre appareil", "Silencieux sur les vrais sites", "Gratuit pour les particuliers"],
};

export const ANATOMY = {
  eyebrow: "Anatomie d'une fausse page",
  title: "Une copie parfaite trompe les yeux. Pas Cho9chmen.",
  intro:
    "Les pages de phishing générées par l'IA reprennent tout : logo, couleurs, textes. Cho9chmen compare ce que la page prétend être avec l'endroit où elle se trouve vraiment.",
  clues: [
    {
      title: "L'adresse",
      body: "betbank-verification.xyz ne fait pas partie des domaines officiels de BET Bank enregistrés dans le registre.",
    },
    {
      title: "L'identité visuelle",
      body: "Logo, couleurs et vocabulaire de BET Bank : l'IA reconnaît la marque que la page prétend être.",
    },
    {
      title: "Le formulaire",
      body: "Le bouton « Se connecter » envoie le mot de passe vers un autre domaine que celui affiché.",
    },
    {
      title: "La pression",
      body: "« Compte suspendu dans 24 h » : l'urgence qui pousse à taper vite, sans réfléchir.",
    },
  ],
  verdict: "Verdict : imitation de BET Bank. Saisie bloquée avant la première lettre.",
} as const;

export const PROMISES = [
  {
    title: "Rien de ce que vous tapez ne sort",
    body: "Les valeurs de vos champs ne quittent jamais l'appareil. Aucun historique de navigation n'est conservé.",
  },
  {
    title: "Silencieux sur les vrais sites",
    body: "Sur le site officiel de votre banque, rien ne s'affiche. Cho9chmen n'intervient qu'en cas de vrai risque.",
  },
  {
    title: "Il explique, il ne juge pas",
    body: "Chaque décision montre ses preuves, en tounsi, en français ou en anglais. En cas de doute : un avertissement, pas un blocage.",
  },
] as const;

export const PIPELINE = {
  title: "Trois vérifications, dans l'ordre.",
  intro:
    "Tout commence quand vous cliquez dans un champ mot de passe, code ou carte. L'IA n'intervient que si les deux premières vérifications ne suffisent pas.",
  layers: [
    {
      key: "registry",
      name: "Domaines officiels",
      body: "La page appartient-elle vraiment à la marque ? Le registre connaît les vrais domaines des banques, e-wallets, opérateurs et services publics.",
      outcome: "Vrai site : rien ne s'affiche",
      tone: "safe",
      timing: "Sur l'appareil",
    },
    {
      key: "rules",
      name: "Règles locales",
      body: "Adresse sosie, extension inhabituelle, formulaire qui envoie ailleurs, marque tunisienne citée hors de son domaine.",
      outcome: "Copie évidente : saisie bloquée",
      tone: "block",
      // Median from eval/results.md (held-out test, rules mode).
      timing: "4 ms (médiane)",
    },
    {
      key: "ai",
      name: "IA, pour les pages inconnues",
      body: "Elle lit la page (texte et capture d'écran), identifie la marque imitée et rend ses preuves. Jamais ce que vous tapez.",
      outcome: "Imitation : bloquée · Doute : avertissement",
      tone: "ai",
      // Median from eval/results.md (held-out test, full pipeline incl. Claude Haiku 5.5).
      timing: "1,8 s (médiane)",
    },
  ],
} as const;

export const AUDIENCES = {
  people: {
    eyebrow: "Pour vous et votre famille",
    title: "« Ab3athli el code. » La phrase qui vide les comptes.",
    body: "Un faux conseiller, un ami piraté, un « livreur » : tous finissent par demander le code reçu par SMS. Cho9chmen le reconnaît au moment où vous le tapez ou le collez, avant l'envoi.",
    points: [
      "Codes à usage unique, numéros de carte (vérifiés par l'algorithme de Luhn) et numéros de CIN",
      "Détection faite sur votre appareil : le code ne part nulle part",
      "Gratuit, pour toute la famille",
    ],
    cta: "Installer l'extension Personnel",
  },
  business: {
    eyebrow: "Pour les entreprises",
    title: "Vos pages de connexion ne seront plus copiées impunément.",
    points: [
      "Une extension Entreprise dédiée, avec l'analyse par l'IA des pages inconnues",
      "Déclarez vos webmail, VPN et ERP : leurs copies sont bloquées",
      "Politique centralisée : bloquer ou avertir",
      "Inscription des postes par code ou politique Chrome Enterprise",
      "Rapport anonyme : des chiffres, jamais d'historique de navigation",
    ],
    cta: "Ouvrir la console entreprise",
  },
};

export const PRICING = {
  title: "Gratuit pour les personnes. Les organisations financent la protection.",
  subtitle: "Tarifs indicatifs, en dinars tunisiens, hors TVA. Plus l'équipe est grande, moins le poste coûte.",
  plans: [
    {
      key: "personal",
      name: "Personnel",
      price: "0 DT",
      period: "",
      features: [
        "Extension Chrome Personnel, sans compte",
        "Vrais sites des marques reconnus, fausses pages confirmées bloquées",
        "Garde-codes, cartes et CIN",
        "Explications en tounsi, français, anglais, arabe",
        "Aucune collecte de données",
      ],
      cta: "Installer l'extension Personnel",
      href: "/install#personnel",
    },
    {
      key: "business",
      name: "Entreprise",
      price: "dès 4 DT",
      period: "/ employé / mois",
      features: [
        "Extension Chrome Entreprise : analyse IA des pages inconnues",
        "Gratuit jusqu'à 10 employés",
        "Pages de connexion de l'entreprise protégées",
        "Politique bloquer / avertir",
        "Alertes à l'équipe sécurité (e-mail, Slack, Teams)",
        "Inscription automatique via Chrome Enterprise",
        "Compteurs anonymes, jamais de suivi nominatif",
      ],
      cta: "Essai gratuit 30 jours",
      href: "/entreprises/demande",
    },
    {
      key: "partner",
      name: "Banques & marques",
      price: "Sur devis",
      period: "",
      features: ["Domaines officiels vérifiés", "Copies bloquées chez tous les utilisateurs", "Badge « Protégé par Cho9chmen »", "Rapport d'imitation anonyme"],
      cta: "Nous contacter",
      href: "/entreprises/demande",
    },
  ],
  /** Volume brackets: the whole company pays the price of its bracket. */
  tiers: [
    { seats: "1 – 10 employés", price: "Gratuit", note: "Pour les TPE" },
    { seats: "11 – 50", price: "6 DT", note: "par employé / mois" },
    { seats: "51 – 200", price: "5,5 DT", note: "par employé / mois" },
    { seats: "201 – 500", price: "5 DT", note: "par employé / mois" },
    { seats: "501 – 1 000", price: "4,5 DT", note: "par employé / mois" },
    { seats: "1 001 +", price: "4 DT", note: "ou sur devis" },
  ],
  discounts: [
    "Paiement annuel : 2 mois offerts (−17 %)",
    "Votre propre clé IA : −10 %",
    "Écoles, associations et secteur public : −30 %",
  ],
} as const;

export const FAQ = [
  {
    key: "privacy",
    question: "Est-ce que Cho9chmen voit ce que je tape ?",
    answer:
      "Non. Les valeurs de vos champs ne quittent jamais votre appareil. L'extension Personnel ne vérifie que l'adresse et le titre de la page. L'extension Entreprise envoie aussi un extrait du texte et une capture, uniquement pour une page inconnue qui demande des identifiants.",
  },
  {
    key: "different",
    question: "En quoi est-ce différent des listes noires du navigateur ?",
    answer:
      "Les listes noires connaissent les mauvaises adresses après coup. Les clones créés par l'IA vivent quelques heures sur des domaines neufs. Cho9chmen juge la page elle-même, au moment de la saisie.",
  },
  {
    key: "wrong",
    question: "Et si Cho9chmen se trompe ?",
    answer:
      "En cas de doute, il avertit au lieu de bloquer, et vous pouvez toujours continuer. Chaque décision affiche ses preuves pour que vous jugiez par vous-même.",
  },
  {
    key: "where",
    question: "Sur quels appareils fonctionne-t-il ?",
    answer:
      "Sur Chrome pour ordinateur (fonctionne aussi dans Edge et Brave). Les membres d'une entreprise reçoivent aussi les alertes sur Android, dans l'application Cho9chmen.",
  },
  {
    key: "which",
    question: "Quelle extension choisir : Personnel ou Entreprise ?",
    answer:
      "Personnel si vous vous protégez vous-même : gratuite, sans compte, elle reconnaît les vrais sites des marques et bloque les fausses pages connues. Entreprise si votre employeur vous a donné un code : elle ajoute l'analyse par l'IA des pages inconnues et applique la politique de votre entreprise. Sans code, elle bloque la navigation, pour que les postes de l'entreprise ne restent jamais sans protection.",
  },
  {
    key: "free",
    question: "C'est vraiment gratuit ?",
    answer:
      "Oui, pour les particuliers. Ce sont les entreprises, les banques et les marques qui financent la protection de leurs employés et de leurs clients.",
  },
] as const;

export const DOWNLOAD = {
  title: "Protégez vos identifiants dès aujourd'hui",
  subtitle: "Deux extensions Chrome : Personnel, gratuite et sans compte ; Entreprise, avec le code de votre employeur.",
  chrome: "Extension Personnel",
  chromeEnterprise: "Extension Entreprise",
  android: "Android",
  soon: "Bientôt",
};
