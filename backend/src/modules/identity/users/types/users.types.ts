export const SETTINGS_THEME = {
  light: 'light',
  dark: 'dark',
};

export type ThemeType = (typeof SETTINGS_THEME)[keyof typeof SETTINGS_THEME];

export const SETTINGS_LANGUAGE = {
  en: 'en',
  fr: 'fr',
  ar: 'ar',
  tn: 'tn',
};

export type LanguageType = (typeof SETTINGS_LANGUAGE)[keyof typeof SETTINGS_LANGUAGE];

export const ACCOUNT_STATUS = {
  inactive: 'inactive',
  active: 'active',
  suspended: 'suspended',
  deactivated: 'deactivated',
  soft_deleted: 'soft_deleted',
};

export type AccountStatusType = (typeof ACCOUNT_STATUS)[keyof typeof ACCOUNT_STATUS];

export const ROLE_SCOPES = {
  BACKOFFICE: 'backoffice',
  USER: 'user',
  SYSTEM: 'system',
} as const;

export type RoleScope = (typeof ROLE_SCOPES)[keyof typeof ROLE_SCOPES];

/**
 * True if any of the given roles is internal (backoffice) — used to decide
 * whether a user is subject to the backoffice-only password policy
 * (AppConfigService.assertBackofficePassword). Mirrors the same
 * `role.is_internal === true` check already used for login-scope gating in
 * AuthService.assertUserAllowedForLoginWithScope.
 */
export function hasInternalRole(roles?: Array<{ is_internal: boolean }> | null): boolean {
  return !!roles?.some((role) => role.is_internal === true);
}

/**
 * Highest `level` among a set of roles — the user's effective privilege
 * rank (higher number = more privileged, see roles.json: super_admin=100,
 * admin=50, ... user=10). No roles ranks at 0, below every real role.
 */
export function getMaxRoleLevel(roles?: Array<{ level: number }> | null): number {
  if (!roles || roles.length === 0) return 0;
  return Math.max(...roles.map((role) => role.level));
}

// Shared response shape for every users/bulk/* endpoint — mirrors
// ProductsService's BulkActionResult. Each id is processed independently
// (not one all-or-nothing transaction), since e.g. bulk hard-delete
// legitimately fails per-item (order history, gift cards…) and one
// blocked customer shouldn't undo the rest of the batch.
export interface BulkActionResult {
  succeeded: number[];
  failed: { id: number; reason: string }[];
}

// "Type d'adresse" on a saved delivery address — a customer-facing label
// only (Domicile / Bureau / Autre), with no effect on delivery itself.
export const USER_ADDRESS_LABEL = {
  home: 'home',
  work: 'work',
  other: 'other',
} as const;

export type UserAddressLabel =
  (typeof USER_ADDRESS_LABEL)[keyof typeof USER_ADDRESS_LABEL];


// ─── User settings: preferences & onboarding (both jsonb) ────────────────
// Both were previously one untyped Record<string, unknown> bag, and
// neither was declared on the settings DTO — so with the global
// ValidationPipe's whitelist:true, every write to them was silently
// dropped before reaching the service. Declaring the real shapes is what
// makes them persist at all.
//
// These interfaces are the registry: a key that isn't declared here (and
// in the matching DTO) does not survive the round trip.

/** Communication consent and notification opt-ins. Deliberately narrow —
 * not a dumping ground for unrelated per-user state, which is why
 * onboarding has its own column rather than living in here. */
export interface UserPreferences {
  // Customer — marketing consent.
  newsletter?: boolean;
  personalized_offers?: boolean;

  // Backoffice — per-admin notification opt-ins. Same column, different
  // audience: a given user only ever has one group of these populated.
  notify_security_alerts?: boolean;
  notify_weekly_summary?: boolean;
}

export const ONBOARDING_STATUS = {
  /** Shown to the customer, not yet resolved. */
  triggered: 'triggered',
  /** Answered through to the end. */
  completed: 'completed',
  /** Dismissed — a real decision, and one that must stop the flow
   * reappearing just as firmly as completing it does. */
  skipped: 'skipped',
} as const;

export type OnboardingStatus =
  (typeof ONBOARDING_STATUS)[keyof typeof ONBOARDING_STATUS];

/**
 * The customer's onboarding state — its own column, not a preference.
 *
 * Three distinct moments, because collapsing them loses real information:
 *  - triggered_at: the flow was first shown. Lets you see who started and
 *    never finished, which one "completed_at or nothing" cannot express.
 *  - resolved_at: completed or skipped (see `status` for which).
 *  - updated_at: the answers were edited afterwards from the account
 *    pages, which is a different event from first resolving them.
 */
export interface OnboardingState {
  status: OnboardingStatus;
  triggered_at: string | null;
  resolved_at: string | null;
  updated_at: string | null;
  /** App-defined answers (see OnboardingAnswersDto). */
  answers: Record<string, unknown>;
}
