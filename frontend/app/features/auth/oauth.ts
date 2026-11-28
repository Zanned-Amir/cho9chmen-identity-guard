import { getDeviceFingerprint } from "@/lib/device-fingerprint";

/** The providers offered on the storefront sign-in.
 *
 * The backend also implements GitHub (strategy, guard and callback all
 * exist under modules/identity/oauth) — it is left out here on purpose:
 * it is not a sign-in method this shop's customers would use. Adding it
 * back is just this array plus an icon in SocialAuthButtons; nothing
 * server-side has to change.
 *
 * Apple is absent for a different reason — it has a config module but no
 * strategy or route, so a button for it could only 404.
 *
 * Facebook has a real strategy/route (unlike Apple), but no app
 * credentials configured yet — hidden here for now, same reasoning as
 * Apple: a button for a provider that isn't actually set up 500s/errors
 * on click instead of working. Put "facebook" back in this array (icon
 * and label already exist in SocialAuthButtons/OAUTH_PROVIDER_LABEL) once
 * FACEBOOK_APP_ID/FACEBOOK_APP_SECRET are actually configured.
 *
 * Google itself is per-deployment, not just per-provider: dev/pre-prod
 * have real GOOGLE_CLIENT_ID/SECRET configured backend-side and it works
 * there, but a fresh deployment (production, at first) does not yet —
 * same 500-on-click failure as Facebook's, just on a provider that *is*
 * otherwise ready. VITE_GOOGLE_OAUTH_ENABLED is inlined at build time
 * like every other VITE_* var, defaults to shown (unset === "true") so
 * existing deployments need no .env change, and only needs setting to
 * "false" in a deployment's own frontend/.env once — flip it back once
 * that deployment's backend actually has Google credentials. */
export type OAuthProvider = "google";
export const OAUTH_PROVIDERS: readonly OAuthProvider[] =
  import.meta.env.VITE_GOOGLE_OAUTH_ENABLED === "false" ? [] : ["google"];

// Every provider with a real icon/label — including "facebook", not
// currently offered (see the comment above). Kept broader than
// OAUTH_PROVIDERS so its label/icon stay ready rather than needing to be
// re-added alongside the array itself once credentials exist.
export const KNOWN_OAUTH_PROVIDERS = ["google", "facebook"] as const;
export type KnownOAuthProvider = (typeof KNOWN_OAUTH_PROVIDERS)[number];

export const OAUTH_PROVIDER_LABEL: Record<KnownOAuthProvider, string> = {
  google: "Google",
  facebook: "Facebook",
};

interface BuildOAuthUrlOptions {
  /** Which app the resulting session belongs to — drives whether the
   * backend applies the backoffice's forced-2FA rule or the customer's own
   * is_m2fa_enabled. */
  scope?: "customer" | "backoffice";
  /** Path (never an absolute URL) to land on once cookies are set. The
   * backend rejects anything off-origin, so keep it relative. */
  redirect?: string;
}

/** Full-page URL that starts an OAuth login.
 *
 * This is deliberately NOT an axios call: OAuth is a browser redirect
 * chain (our API → the provider → our API → back here), so it has to be a
 * real navigation. `auth_type=cookie` tells the backend to finish by
 * setting the same session cookies a normal password login sets, rather
 * than returning tokens in a JSON body.
 *
 * The query params mirror what the provider guards read off the request to
 * build their `state` — see GoogleAuthGuard.getAuthenticateOptions. */
export function buildOAuthLoginUrl(
  provider: OAuthProvider,
  { scope = "customer", redirect }: BuildOAuthUrlOptions = {},
): string {
  // Mirrors OauthService.resolveOAuthRedirect's own fallback (host +
  // /backoffice/overview/dashboard vs /auth/oauth-callback) — but the
  // backend only reaches that fallback when `redirect` is absent, and
  // this always used to send one (defaulting to /auth/oauth-callback
  // unconditionally), so a backoffice-scope login never actually got the
  // backend's dashboard fallback: it went through the customer-only
  // oauth-callback page regardless, which then routed a staff account
  // through the customer-only onboarding check. Deciding the default
  // here, per scope, is what actually lets a caller land where they mean
  // to just by passing `scope` — no per-call-site `redirect` needed.
  const resolvedRedirect =
    redirect ?? (scope === "backoffice" ? "/backoffice/overview/dashboard" : "/auth/oauth-callback");

  const params = new URLSearchParams({
    auth_type: "cookie",
    action: "login",
    login_scope: scope,
    redirect: resolvedRedirect,
  });

  const fingerprint = getDeviceFingerprint();
  if (fingerprint) params.set("device_fingerprint", fingerprint);

  return `${import.meta.env.VITE_API_URL}/oauth/${provider}/login?${params.toString()}`;
}

/** Starts the redirect chain. Uses assign (not replace) so the browser's
 * back button still returns to the login page if the user bails out at the
 * provider's consent screen. */
export function startOAuthLogin(
  provider: OAuthProvider,
  options?: BuildOAuthUrlOptions,
): void {
  window.location.assign(buildOAuthLoginUrl(provider, options));
}
