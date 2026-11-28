import { Injectable } from '@nestjs/common';
import { type ExtractedIndicator, type HeuristicSignal, INDICATOR_TYPE } from '../security.types';

/** Brands most often impersonated in Tunisia, with their real domains. */
export interface ProtectedBrandRule {
  name: string;
  keywords: string[];
  domains: string[];
}

/** Seed for the brand registry; the live list comes from the database (see BrandsService). */
export const DEFAULT_PROTECTED_BRANDS: ProtectedBrandRule[] = [
  {
    name: 'La Poste Tunisienne',
    keywords: ['poste', 'rapid-poste', 'rapidposte'],
    domains: ['poste.tn'],
  },
  { name: 'D17', keywords: ['d17'], domains: ['d17.tn', 'poste.tn'] },
  { name: 'BIAT', keywords: ['biat'], domains: ['biat.com.tn'] },
  { name: 'STB', keywords: ['stb'], domains: ['stb.com.tn'] },
  { name: 'BNA', keywords: ['bna'], domains: ['bna.tn'] },
  { name: 'Attijari Bank', keywords: ['attijari'], domains: ['attijaribank.com.tn'] },
  { name: 'Amen Bank', keywords: ['amen bank', 'amenbank'], domains: ['amenbank.com.tn'] },
  { name: 'Ooredoo', keywords: ['ooredoo'], domains: ['ooredoo.tn'] },
  { name: 'Orange Tunisie', keywords: ['orange'], domains: ['orange.tn'] },
  {
    name: 'Tunisie Telecom',
    keywords: ['tunisie telecom', 'tunisietelecom'],
    domains: ['tunisietelecom.tn'],
  },
  { name: 'Flouci', keywords: ['flouci'], domains: ['flouci.com'] },
  { name: 'CNSS', keywords: ['cnss'], domains: ['cnss.tn'] },
  { name: 'STEG', keywords: ['steg'], domains: ['steg.com.tn'] },
  { name: 'SONEDE', keywords: ['sonede'], domains: ['sonede.com.tn'] },
  { name: 'Aramex', keywords: ['aramex'], domains: ['aramex.com'] },
  { name: 'DHL', keywords: ['dhl'], domains: ['dhl.com'] },
  { name: 'PayPal', keywords: ['paypal'], domains: ['paypal.com'] },
  {
    name: 'Facebook / Meta',
    keywords: ['facebook', 'meta'],
    domains: ['facebook.com', 'meta.com'],
  },
  {
    name: 'Microsoft',
    keywords: ['microsoft', 'outlook', 'office365'],
    domains: ['microsoft.com', 'live.com', 'office.com'],
  },
  // Fictional brands for the demo and tests (rule: no testing against real organizations). Same as eval/brands.json.
  {
    name: 'Banque Exemple de Tunisie (DEMO)',
    keywords: ['betbank', 'bet bank', 'banque exemple'],
    domains: ['betbank.example'],
  },
  { name: 'D-Pay Wallet (DEMO)', keywords: ['dpay', 'd-pay'], domains: ['dpay.example'] },
  { name: 'Tunitel Telecom (DEMO)', keywords: ['tunitel'], domains: ['tunitel.example'] },
  {
    name: 'Barid Express (DEMO)',
    keywords: ['barid express', 'baridexpress'],
    domains: ['baridexpress.example'],
  },
  { name: 'Sahla Pay (DEMO)', keywords: ['sahla pay', 'sahlapay'], domains: ['sahlapay.example'] },
  {
    name: 'Medina Mail (DEMO)',
    keywords: ['medina mail', 'medinamail'],
    domains: ['medinamail.example'],
  },
];

let protectedBrands: ProtectedBrandRule[] = DEFAULT_PROTECTED_BRANDS;

/** Replaces the in-memory brand list after the registry changes. */
export function setProtectedBrands(brands: ProtectedBrandRule[]) {
  protectedBrands = brands;
}

/** Whether a domain belongs to a protected brand (used to keep official sites silent). */
export function findOfficialBrand(domain: string): string | null {
  const match = protectedBrands.find((b) =>
    b.domains.some((d) => domain === d || domain.endsWith(`.${d}`))
  );
  return match?.name ?? null;
}

/** The registry entry for a brand the AI says a page claims to be. */
export function findProtectedBrandByClaim(claim: string): ProtectedBrandRule | null {
  const c = claim.toLowerCase();
  const escapeRegex = (k: string) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return (
    protectedBrands.find(
      (b) =>
        c.includes(b.name.toLowerCase()) ||
        b.keywords.some((k) => k.length >= 3 && new RegExp(`\\b${escapeRegex(k)}\\b`, 'i').test(c))
    ) ?? null
  );
}

const URL_SHORTENERS = [
  'bit.ly',
  'tinyurl.com',
  'goo.gl',
  't.co',
  'is.gd',
  'cutt.ly',
  'rb.gy',
  'shorturl.at',
  'ow.ly',
  'tiny.cc',
];
const RISKY_TLDS = [
  'xyz',
  'top',
  'click',
  'live',
  'shop',
  'buzz',
  'icu',
  'rest',
  'monster',
  'cfd',
  'sbs',
  'info',
  'online',
  'site',
];

/** Pressure vocabulary in English, French, Arabic and Tunisian (Latin script). */
const URGENCY_WORDS = [
  'urgent',
  'immediately',
  'within 24',
  'last chance',
  'suspended',
  'blocked',
  'verify now',
  'immédiatement',
  'dernier délai',
  'dernière chance',
  'suspendu',
  'bloqué',
  'bloquée',
  'sous 24h',
  'expire',
  'عاجل',
  'فورا',
  'آخر أجل',
  'تعليق',
  'حظر',
  'tawa',
  'fissa3',
  'fisa3',
  'ekher fourssa',
  'mbloki',
];
const MONEY_WORDS = [
  'you won',
  'winner',
  'prize',
  'gift',
  'refund',
  'free',
  'bitcoin',
  'crypto',
  'investment',
  'profit',
  'gagné',
  'gagnant',
  'cadeau',
  'remboursement',
  'gratuit',
  'investissement',
  'bénéfice',
  'ربحت',
  'جائزة',
  'هدية',
  'استرجاع',
  'rba7t',
  'cadeau',
  'flous',
];
const CREDENTIAL_WORDS = [
  'password',
  'otp',
  'code',
  'pin',
  'cvv',
  'card number',
  'login',
  'verify your account',
  'mot de passe',
  'code de vérification',
  'numéro de carte',
  'identifiant',
  'confirmez vos',
  'كلمة السر',
  'الرمز',
  'رقم البطاقة',
  'code mta3ek',
  'ab3athli el code',
];
const PAYMENT_DETAILS_WORDS = [
  'rib',
  'iban',
  'virement',
  'wire transfer',
  'bank details',
  'nouveau compte',
  'new account',
];

const URL_REGEX =
  /\b((?:https?:\/\/|www\.)[^\s<>"']+|[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:tn|com|net|org|xyz|top|click|live|shop|info|online|site|ly|me|io|co|app)(?:\/[^\s<>"']*)?)/gi;
const PHONE_REGEX =
  /(?:\+|00)?216[\s.-]?\d{2}[\s.-]?\d{3}[\s.-]?\d{3}|\b[2-9]\d[\s.-]?\d{3}[\s.-]?\d{3}\b|(?:\+|00)\d{8,14}/g;
const EMAIL_REGEX = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;

export interface HeuristicResult {
  signals: HeuristicSignal[];
  indicators: ExtractedIndicator[];
  /** 0-100, from the rule engine alone. */
  score: number;
  suspected_brand: string | null;
}

/**
 * Deterministic first pass: cheap, explainable, and still works when the
 * AI is unavailable. Its signals are also handed to the model as context.
 */
@Injectable()
export class HeuristicsService {
  analyzeContent(content: string, sender?: string | null): HeuristicResult {
    const text = `${sender ?? ''}\n${content}`;
    const lower = text.toLowerCase();
    const signals: HeuristicSignal[] = [];
    const indicators = this.extractIndicators(text);

    const urgency = URGENCY_WORDS.find((w) => lower.includes(w));
    if (urgency)
      signals.push({
        code: 'urgency_language',
        label: 'Pressure / urgency wording',
        weight: 15,
        excerpt: urgency,
      });

    const money = MONEY_WORDS.find((w) => lower.includes(w));
    if (money)
      signals.push({
        code: 'money_lure',
        label: 'Prize, refund or money lure',
        weight: 15,
        excerpt: money,
      });

    const credential = CREDENTIAL_WORDS.find((w) => lower.includes(w));
    if (credential)
      signals.push({
        code: 'credential_request',
        label: 'Asks for a code, password or card details',
        weight: 25,
        excerpt: credential,
      });

    const payment = PAYMENT_DETAILS_WORDS.find((w) => lower.includes(w));
    if (payment)
      signals.push({
        code: 'payment_change',
        label: 'Mentions bank transfer or account change',
        weight: 15,
        excerpt: payment,
      });

    let suspected_brand: string | null = null;
    const domains = indicators.filter((i) => i.type === INDICATOR_TYPE.DOMAIN).map((i) => i.value);

    for (const domain of domains) {
      if (URL_SHORTENERS.includes(domain)) {
        signals.push({
          code: 'url_shortener',
          label: 'Link hidden behind a URL shortener',
          weight: 15,
          excerpt: domain,
        });
      }
      if (/^\d{1,3}(\.\d{1,3}){3}$/.test(domain)) {
        signals.push({
          code: 'ip_url',
          label: 'Link points to a raw IP address',
          weight: 25,
          excerpt: domain,
        });
      }
      if (domain.startsWith('xn--') || domain.includes('.xn--')) {
        signals.push({
          code: 'punycode',
          label: 'Internationalised look-alike domain (punycode)',
          weight: 25,
          excerpt: domain,
        });
      }
      const tld = domain.split('.').pop() ?? '';
      if (RISKY_TLDS.includes(tld)) {
        signals.push({
          code: 'risky_tld',
          label: `Unusual domain ending (.${tld})`,
          weight: 10,
          excerpt: domain,
        });
      }
      if (domain.split('.').length > 4 || domain.split('-').length > 3) {
        signals.push({
          code: 'complex_domain',
          label: 'Overly long or hyphenated domain',
          weight: 10,
          excerpt: domain,
        });
      }

      const brand = this.findLookalikeBrand(domain);
      if (brand) {
        suspected_brand = brand;
        signals.push({
          code: 'brand_lookalike',
          label: `Domain imitates ${brand}`,
          weight: 35,
          excerpt: domain,
        });
      }
    }

    if (!suspected_brand) {
      const mentioned = protectedBrands.find((b) =>
        b.keywords.some((k) => new RegExp(`\\b${k}\\b`, 'i').test(text))
      );
      if (
        mentioned &&
        domains.length > 0 &&
        !domains.some((d) => this.isOfficialDomain(d, mentioned.domains))
      ) {
        suspected_brand = mentioned.name;
        signals.push({
          code: 'brand_off_domain',
          label: `Mentions ${mentioned.name} but links elsewhere`,
          weight: 25,
        });
      }
    }

    const score = Math.min(
      100,
      signals.reduce((sum, s) => sum + s.weight, 0)
    );
    return { signals, indicators, score, suspected_brand };
  }

  extractIndicators(text: string): ExtractedIndicator[] {
    const found = new Map<string, ExtractedIndicator>();
    const add = (type: ExtractedIndicator['type'], value: string) =>
      found.set(`${type}:${value}`, { type, value });

    for (const email of text.match(EMAIL_REGEX) ?? []) {
      add(INDICATOR_TYPE.EMAIL, email.toLowerCase());
    }
    const withoutEmails = text.replace(EMAIL_REGEX, ' ');
    for (const raw of withoutEmails.match(URL_REGEX) ?? []) {
      const url = raw.replace(/[.,;:!?)\]]+$/, '');
      const domain = this.extractDomain(url);
      if (!domain) continue;
      add(INDICATOR_TYPE.URL, url);
      add(INDICATOR_TYPE.DOMAIN, domain);
    }
    for (const phone of withoutEmails.match(PHONE_REGEX) ?? []) {
      add(INDICATOR_TYPE.PHONE, phone.replace(/[\s.-]/g, ''));
    }
    return [...found.values()];
  }

  extractDomain(url: string): string | null {
    try {
      const withScheme = /^https?:\/\//i.test(url) ? url : `http://${url}`;
      return new URL(withScheme).hostname.toLowerCase().replace(/^www\./, '');
    } catch {
      return null;
    }
  }

  private isOfficialDomain(domain: string, official: string[]): boolean {
    return official.some((o) => domain === o || domain.endsWith(`.${o}`));
  }

  /** A domain that names a protected brand without being one of its real domains. */
  private findLookalikeBrand(domain: string): string | null {
    const flattened = domain
      .replace(/0/g, 'o')
      .replace(/1/g, 'l')
      .replace(/3/g, 'e')
      .replace(/-/g, '');
    for (const brand of protectedBrands) {
      if (this.isOfficialDomain(domain, brand.domains)) return null;
      const hit = brand.keywords.some((k) => {
        const key = k.replace(/[\s-]/g, '');
        return key.length >= 4 && flattened.includes(key);
      });
      if (hit) return brand.name;
    }
    return null;
  }
}
