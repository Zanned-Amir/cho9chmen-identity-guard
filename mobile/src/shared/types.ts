export type GuardLanguage = 'aeb-Latn' | 'fr' | 'en' | 'ar';
export type LanguageSetting = 'auto' | GuardLanguage;
export type GuardAction = 'allow' | 'warn' | 'block';
export type SensitiveKind = 'otp' | 'card' | 'national_id';

/** Same shape as the API (check-page / analyze-page). */
export interface GuardVerdict {
  action: GuardAction;
  source: 'allowlist' | 'rules' | 'ai' | 'rules_fallback' | 'trusted' | 'offline';
  domain: string;
  impersonated_brand: string | null;
  official_domains: string[];
  reasons: { code: string; label: string }[];
  evidence: string[];
  headline: string | null;
  explanation: string | null;
  allow_override: boolean;
}

/** What the page bridge reports when a credential field is focused (never a typed value). */
export interface PageFacts {
  title: string;
  fieldKinds: string[];
  formActionDomain: string | null;
  visibleText: string;
}

export type BridgeMessage =
  | { type: 'guard:credential-focus'; page: PageFacts }
  | { type: 'guard:blocked-focus' }
  | { type: 'guard:sensitive-number'; kind: SensitiveKind | null };
