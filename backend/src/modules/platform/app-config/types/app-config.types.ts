export const BACKOFFICE_PASSWORD_POLICIES = {
  MIN_8: 'min_8',
  MIN_10: 'min_10',
  MIN_12_WITH_SYMBOL: 'min_12_with_symbol',
  MIN_12_WITH_UPPER_LOWER_NUMBER_SYMBOL: 'min_12_with_upper_lower_number_symbol',
} as const;

export type BackofficePasswordPolicy =
  (typeof BACKOFFICE_PASSWORD_POLICIES)[keyof typeof BACKOFFICE_PASSWORD_POLICIES];

/**
 * Concrete, checkable requirements behind a named backoffice password
 * policy — this is the thing that actually gets enforced; the enum value
 * stored on AppConfig is just which row of this table is active.
 */
export interface PasswordPolicyRequirements {
  minLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireNumbers: boolean;
  requireSpecialChars: boolean;
}

const BACKOFFICE_PASSWORD_POLICY_REQUIREMENTS: Record<
  BackofficePasswordPolicy,
  PasswordPolicyRequirements
> = {
  [BACKOFFICE_PASSWORD_POLICIES.MIN_8]: {
    minLength: 8,
    requireUppercase: false,
    requireLowercase: false,
    requireNumbers: false,
    requireSpecialChars: false,
  },
  [BACKOFFICE_PASSWORD_POLICIES.MIN_10]: {
    minLength: 10,
    requireUppercase: false,
    requireLowercase: false,
    requireNumbers: false,
    requireSpecialChars: false,
  },
  [BACKOFFICE_PASSWORD_POLICIES.MIN_12_WITH_SYMBOL]: {
    minLength: 12,
    requireUppercase: false,
    requireLowercase: false,
    requireNumbers: false,
    requireSpecialChars: true,
  },
  [BACKOFFICE_PASSWORD_POLICIES.MIN_12_WITH_UPPER_LOWER_NUMBER_SYMBOL]: {
    minLength: 12,
    requireUppercase: true,
    requireLowercase: true,
    requireNumbers: true,
    requireSpecialChars: true,
  },
};

/**
 * Maps the admin-configured `backoffice_password_policy` enum value to its
 * concrete requirements. Falls back to the strictest tier for any unknown
 * value (e.g. a stale/corrupt DB row) rather than silently under-enforcing.
 */
export function resolveBackofficePasswordRequirements(
  policy: BackofficePasswordPolicy
): PasswordPolicyRequirements {
  return (
    BACKOFFICE_PASSWORD_POLICY_REQUIREMENTS[policy] ??
    BACKOFFICE_PASSWORD_POLICY_REQUIREMENTS[
      BACKOFFICE_PASSWORD_POLICIES.MIN_12_WITH_UPPER_LOWER_NUMBER_SYMBOL
    ]
  );
}

/**
 * Returns a human-readable list of the requirements `password` fails to
 * meet (empty array = compliant). Used both to reject a submitted password
 * and to build the error message.
 */
export function getUnmetPasswordRequirements(
  password: string,
  requirements: PasswordPolicyRequirements
): string[] {
  const unmet: string[] = [];

  if (!password || password.length < requirements.minLength) {
    unmet.push(`at least ${requirements.minLength} characters`);
  }
  if (requirements.requireUppercase && !/[A-Z]/.test(password)) {
    unmet.push('one uppercase letter');
  }
  if (requirements.requireLowercase && !/[a-z]/.test(password)) {
    unmet.push('one lowercase letter');
  }
  if (requirements.requireNumbers && !/\d/.test(password)) {
    unmet.push('one number');
  }
  if (requirements.requireSpecialChars && !/[!@#$%^&*()_+\-=[\]{};:'"\\|,.<>/?]/.test(password)) {
    unmet.push('one special character');
  }

  return unmet;
}
