export const OAUTH_PROVIDER = {
  google: 'google',
  facebook: 'facebook',
  apple: 'apple',
  github: 'github',
} as const;

export type OAUTH_PROVIDER =
  (typeof OAUTH_PROVIDER)[keyof typeof OAUTH_PROVIDER];

export interface BaseOAuthState {
  device_fingerprint: string | null;
  auth_type: 'none' | 'header' | 'cookie';
  user_id: number | null;
  action: 'link' | 'login' | null;
  link_token: string | null;
  login_scope: 'customer' | 'backoffice';
  /** Absolute frontend URL to return the browser to after a successful
   * cookie login. Null for header/API flows, which read the tokens off
   * the JSON response instead. */
  redirect: string | null;
}

/**
 * What a provider guard's `handleRequest` returns in place of a real user
 * when the OAuth attempt failed — consent denied, invalid state, or an
 * error thrown inside the strategy's `validate()` (account creation
 * failed, email unverified, etc.).
 *
 * It's shaped as a fake "user" (not a thrown exception) so it can flow
 * through Nest's normal `@CurrentUser()` → controller →
 * ResponseInterceptor path instead of the exception-filter path — see
 * handleOAuthGuardFailure's own comment for why that distinction matters
 * for the redirect to actually work.
 */
export interface OAuthFailureMarker {
  __oauth_failed: true;
  provider: OAUTH_PROVIDER;
  reason: string;
}

export function isOAuthFailureMarker(
  value: unknown,
): value is OAuthFailureMarker {
  return (
    !!value &&
    typeof value === 'object' &&
    (value as OAuthFailureMarker).__oauth_failed === true
  );
}
