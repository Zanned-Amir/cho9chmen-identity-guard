export type GuardLanguage = 'aeb-Latn' | 'fr' | 'en' | 'ar';
export type LanguageSetting = 'auto' | GuardLanguage;
export type FieldKind = 'password' | 'card' | 'otp' | 'national_id';
export type GuardAction = 'allow' | 'warn' | 'block';

/** Shape returned by the API (check-page / analyze-page). */
export interface GuardVerdict {
  action: GuardAction;
  source: 'allowlist' | 'rules' | 'ai' | 'rules_fallback' | 'trusted' | 'offline';
  domain: string;
  impersonated_brand: string | null;
  official_brand?: string | null;
  official_domains: string[];
  reasons: { code: string; label: string }[];
  evidence: string[];
  headline: string | null;
  explanation: string | null;
  allow_override: boolean;
  organization_name?: string | null;
}

export interface GuardSettings {
  apiBase: string;
  language: LanguageSetting;
  trustedDomains: string[];
  enrollmentCode: string | null;
  organizationName: string | null;
  /** The company's own sign-in domains (webmail, VPN…): official for its employees. */
  companyDomains: string[];
}

/** What the content script knows about the page. Never contains typed values. */
export interface PageFacts {
  url: string;
  title: string;
  fieldKinds: FieldKind[];
  formActionDomain: string | null;
  visibleText: string;
}

export type GuardMessage =
  | { type: 'guard:check-page'; page: PageFacts }
  | { type: 'guard:page-context' }
  | { type: 'guard:open-real-site'; domain: string }
  | { type: 'guard:trust-site'; domain: string }
  | { type: 'guard:get-settings' }
  | { type: 'guard:save-settings'; settings: Partial<GuardSettings> }
  | { type: 'guard:enroll'; code: string }
  | { type: 'guard:feedback'; domain: string; choice: FeedbackChoice; verdictAction: GuardAction }
  | { type: 'guard:override' };

/** "Cho9chmen got this wrong": only the domain, the verdict shown and the user's choice are sent. */
export type FeedbackChoice = 'legitimate' | 'should_block';

/** Answer to guard:page-context: lets the content script stay quiet on official and trusted sites. */
export interface PageContext {
  language: GuardLanguage;
  official: boolean;
  trusted: boolean;
}
