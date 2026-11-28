import { data, redirect } from "react-router";
import type { Me } from "@/features/auth/api";

const API_URL = import.meta.env.VITE_API_URL;

interface Envelope<T> {
  data: T;
}

const ME_CACHE_TTL_MS = 15_000;
const ME_CACHE_MAX_ENTRIES = 500;

interface MeCacheEntry {
  me: Me | null;
  expiresAt: number;
}

/**
 * The three answers a session check can produce, kept apart because two
 * of them used to collapse into the same `null`.
 *
 * `anonymous` is the backend saying "this request has no valid session".
 * `unavailable` is the backend not saying anything at all — it's down,
 * unreachable, or erroring. Treating the second as the first is what made
 * a backend restart bounce a signed-in admin to the login page, where the
 * login form couldn't work either because the backend was still down.
 */
export type AuthState = (
  | { status: "authenticated"; me: Me }
  | { status: "anonymous"; me: null }
  | { status: "unavailable"; me: null }
  // The session is valid, but the backoffice network gate refused this
  // address. A fourth state rather than a flavour of "anonymous": sending
  // them to the login form would loop, because signing in again from the
  // same network is refused at the same door.
  | {
      status: "network_blocked";
      me: null;
      clientIp: string | null;
      bypassAvailable: boolean;
    }
) & {
  /**
   * Set whenever this call had to silently refresh an expired access
   * token — on EVERY outcome, not only a successful one.
   *
   * Deliberately outside the union. Refresh tokens rotate on use: the
   * moment attemptRefresh() returns, the backend has already revoked the
   * token the browser is holding and minted a replacement. That is true
   * regardless of what /auth/me then says, so the new cookies have to
   * reach the browser even when the answer is "anonymous".
   *
   * Dropping them is not a missed optimisation, it is a broken session:
   * the browser keeps presenting a revoked token, and the backend treats
   * a second use past REFRESH_TOKEN_REUSE_GRACE_MS (10s) as a replay and
   * deletes the session outright. That is exactly why a session could
   * survive two or three quick reloads and then sign the user out.
   *
   * Every loader must forward this via applyAuthCookies /
   * redirectWithAuthCookies.
   */
  refreshedSetCookies?: string[];
};

const ANONYMOUS: AuthState = { status: "anonymous", me: null };
const UNAVAILABLE: AuthState = { status: "unavailable", me: null };

/** Mirrors BACKOFFICE_IP_BLOCKED_CODE on the backend. */
const BACKOFFICE_IP_BLOCKED = "BACKOFFICE_IP_BLOCKED";

/** Mirrors ERROR_CODE.TWO_FACTOR_REQUIRED on the backend (JwtAuthGuard). */
const TWO_FACTOR_REQUIRED = "TWO_FACTOR_REQUIRED";

// Process-local cache, keyed by the raw "authentication" cookie value.
// Dedupes the /auth/me round-trip across rapid navigations by the same
// session — every layout loader (BackofficeLayout, StorefrontLayout, etc.)
// re-runs on each route change, so without this a user clicking through
// several backoffice pages in a few seconds would hit the backend on every
// click.
//
// Bounded staleness: a server-side revocation (forced logout, role change)
// can take up to ME_CACHE_TTL_MS to show up in the route-gate redirect.
// That's acceptable because this gate is a UX fast-path, not the security
// boundary — every real data-fetching API call is independently
// re-verified by the backend's JwtAuthGuard/AuthorizationGuard regardless
// of what this cache says. In a multi-instance deployment each instance
// holds its own cache; that only lowers the hit rate, it never serves
// data older than the TTL.
const meCache = new Map<string, MeCacheEntry>();

function pruneMeCache() {
  if (meCache.size <= ME_CACHE_MAX_ENTRIES) return;

  const now = Date.now();
  for (const [key, entry] of meCache) {
    if (entry.expiresAt <= now) meCache.delete(key);
  }

  // Still over the cap after clearing expired entries — drop the oldest.
  while (meCache.size > ME_CACHE_MAX_ENTRIES) {
    const oldestKey = meCache.keys().next().value;
    if (oldestKey === undefined) break;
    meCache.delete(oldestKey);
  }
}

type RefreshResult =
  | { ok: true; setCookies: string[] }
  | { ok: false; setCookies: string[] };

/**
 * Attempts POST /auth/c/refresh, forwarding the incoming request's
 * cookies the same way fetchAuthState does. On success `setCookies` holds
 * the fresh `authentication` and `refresh` cookies (per AuthService.
 * refreshTokenWithCookies).
 *
 * On failure it can still carry Set-Cookie headers: when the backend
 * refuses the refresh token it clears both cookies (JwtRefreshAuthGuard).
 * Those have to reach the browser too, or it keeps presenting the dead
 * token and every navigation retries the same doomed refresh.
 */
async function attemptRefresh(cookie: string): Promise<RefreshResult> {
  try {
    const response = await fetch(`${API_URL}/auth/c/refresh`, {
      method: "POST",
      headers: { cookie },
    });
    const setCookies = response.headers.getSetCookie();
    return { ok: response.ok && setCookies.length > 0, setCookies };
  } catch {
    return { ok: false, setCookies: [] };
  }
}

function anonymousAfterFailedRefresh(refresh: RefreshResult): AuthState {
  return refresh.setCookies.length > 0
    ? { ...ANONYMOUS, refreshedSetCookies: refresh.setCookies }
    : ANONYMOUS;
}

/** Pulls just the `name=value` pairs back out of a Set-Cookie header value
 * (which also carries Path/HttpOnly/Expires/etc. that a request Cookie
 * header must not repeat), for building the retry request's own Cookie
 * header below. */
function cookiePairFromSetCookie(setCookie: string): string {
  return setCookie.split(";", 1)[0]!.trim();
}

/**
 * Resolves the caller's session, distinguishing "no session" from "could
 * not ask". Forwards the incoming request's cookies manually —
 * server-to-server fetch calls don't carry the browser's cookie jar
 * automatically the way the client-side axios instance does.
 *
 * On a 401 (access token expired, refresh token still good), silently
 * refreshes and retries once before giving up — this used to be a "v1
 * simplification" left for lib/interceptors.ts's client-side version to
 * cover, on the theory that hitting it was rare. It isn't: every
 * navigation in this app (a full page load or a client-side transition
 * alike) re-runs a loader through here, which is the *dominant* path a
 * signed-in visitor's requests take — lib/interceptors.ts only ever sees
 * a request that reaches the browser's own fetch layer, i.e. one that
 * *isn't* a loader. Without this, the very first navigation after an
 * access token's natural expiry silently signed everyone out, even
 * though their refresh token was still perfectly valid.
 *
 * A successful refresh here issues new cookies the *browser* hasn't
 * received yet — the caller must forward them via applyAuthCookies /
 * redirectWithAuthCookies below, or the next navigation repeats this
 * exact situation with a refresh token that's already been consumed.
 */
/** One /auth/me round-trip, in the shape fetchAuthState needs to decide
 * whether it's worth retrying after a refresh: `retryable` means "this was
 * specifically a 401", every other outcome (a real verdict, or the
 * backend being unreachable) is already final. Split out of
 * fetchAuthState so the same call can be made twice — once with the
 * request's original cookies, once more after a successful refresh —
 * without duplicating the response-parsing logic. */
async function callMe(
  cookie: string,
): Promise<{ retryable: true } | { retryable: false; state: AuthState; me: Me | null }> {
  try {
    // include_roles is required — GET /auth/me omits the roles relation
    // (and therefore permissions/is_internal) unless explicitly asked for.
    //
    // No include_settings needed: /auth/me always derives
    // on_boarding_completed as a plain column, so routing reads a boolean off a
    // response every loader already fetches.
    const response = await fetch(`${API_URL}/auth/me?include_roles=true`, {
      headers: { cookie },
    });

    if (response.ok) {
      const body = (await response.json()) as Envelope<Me>;
      const me = body.data ?? null;
      return { retryable: false, me, state: me ? { status: "authenticated", me } : ANONYMOUS };
    }

    if (response.status === 403) {
      // A 403 is normally a real verdict on the session, but the network
      // gate uses one too — and those two need opposite handling, so the
      // body has to be read to tell them apart.
      // Under `details`, not `message`: AllExceptionsFilter lifts the
      // thrown object's `.message` to a top-level string and keeps the
      // full payload under `details`.
      const body = (await response.json().catch(() => null)) as {
        details?: { code?: string; client_ip?: string; bypass_available?: boolean };
      } | null;

      if (body?.details?.code === BACKOFFICE_IP_BLOCKED) {
        return {
          retryable: false,
          me: null,
          state: {
            status: "network_blocked",
            me: null,
            clientIp: body.details.client_ip ?? null,
            bypassAvailable: body.details.bypass_available === true,
          },
        };
      }
      return { retryable: false, me: null, state: ANONYMOUS };
    }

    if (response.status === 401) {
      // A session that passed the password but not the second factor yet
      // (login → verify-otp) is a real verdict, not an expired token: a
      // refresh can't complete M2FA, and the refresh guard answers an
      // M2FA-pending refresh token by clearing both cookies — which, via
      // the auth layout's loader, wiped the session right before
      // VerifyOtp*Page fired send-m2fa-otp, so the code was never sent.
      const body = (await response.json().catch(() => null)) as {
        code?: string;
        details?: { code?: string };
      } | null;
      const code = body?.code ?? body?.details?.code;
      if (code === TWO_FACTOR_REQUIRED) {
        return { retryable: false, me: null, state: ANONYMOUS };
      }
      return { retryable: true };
    }

    // Anything else — a 500, a 502 from a proxy in front of a restarting
    // backend — means the question went unanswered, and the caller must
    // not read it as "signed out".
    return { retryable: false, me: null, state: UNAVAILABLE };
  } catch {
    // fetch() only rejects on a transport failure: connection refused,
    // DNS, timeout, aborted socket. Every one of those means the backend
    // is unreachable, never that the user is signed out.
    return { retryable: false, me: null, state: UNAVAILABLE };
  }
}

// Must match the backend's COOKIE_NAME_PREFIX ("dev_" on pre-prod), so this
// environment never reads another one's session cookies. Letters, digits,
// "_" and "-" only, so it is safe inside the patterns below.
const COOKIE_NAME_PREFIX = (import.meta.env.VITE_COOKIE_NAME_PREFIX ?? "").replace(
  /[^A-Za-z0-9_-]/g,
  "",
);

export async function fetchAuthState(request: Request): Promise<AuthState> {
  const cookie = request.headers.get("cookie");
  if (!cookie) return ANONYMOUS;

  const authCookieMatch = cookie.match(
    new RegExp(`(?:^|;\\s*)${COOKIE_NAME_PREFIX}authentication=([^;]+)`),
  );
  const hasRefreshCookie = new RegExp(`(?:^|;\\s*)${COOKIE_NAME_PREFIX}refresh=`).test(cookie);

  // No access token cookie at all is the common case for a storefront
  // guest — but it's also exactly what an *expired* access token looks
  // like: the browser drops a cookie once its own Expires time passes, it
  // never arrives here as "present but rejected". A refresh cookie with
  // no access token cookie is the one shape worth a refresh attempt
  // before concluding anonymous; anything else (no cookies at all) is a
  // guest, not worth a round-trip to find out.
  if (!authCookieMatch) {
    if (!hasRefreshCookie) return ANONYMOUS;

    const refresh = await attemptRefresh(cookie);
    if (!refresh.ok) return anonymousAfterFailedRefresh(refresh);
    const { setCookies } = refresh;

    const retryCookie = setCookies.map(cookiePairFromSetCookie).join("; ");
    const result = await callMe(retryCookie);

    // From here every exit carries setCookies, whatever the verdict. The
    // rotation already happened server-side, so the browser is holding a
    // revoked token until it receives these — see refreshedSetCookies.
    if (result.retryable) {
      // Refreshed, but /auth/me still refuses: treat as signed out rather
      // than looping — while still returning the rotated cookies.
      return { ...ANONYMOUS, refreshedSetCookies: setCookies };
    }

    if (result.state.status === "authenticated") {
      return { ...result.state, refreshedSetCookies: setCookies };
    }
    return { ...result.state, refreshedSetCookies: setCookies };
  }

  const cacheKey = authCookieMatch[1]!;
  const cached = meCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.me
      ? { status: "authenticated", me: cached.me }
      : ANONYMOUS;
  }

  const first = await callMe(cookie);

  // A present-but-rejected access token (malformed, wrong signature, or
  // — the same expiry case as above, just caught here instead because
  // this cookie header still had *a* value for "authentication" even
  // though the token inside it is stale) — same refresh-and-retry, just
  // entered from the other branch.
  if (first.retryable) {
    if (!hasRefreshCookie) return ANONYMOUS;

    const refresh = await attemptRefresh(cookie);
    if (!refresh.ok) return anonymousAfterFailedRefresh(refresh);
    const { setCookies } = refresh;

    const retryCookie = setCookies.map(cookiePairFromSetCookie).join("; ");
    const result = await callMe(retryCookie);

    // Same as above — every exit from here carries setCookies.
    if (result.retryable) {
      return { ...ANONYMOUS, refreshedSetCookies: setCookies };
    }

    if (result.state.status === "authenticated") {
      return { ...result.state, refreshedSetCookies: setCookies };
    }
    return { ...result.state, refreshedSetCookies: setCookies };
  }

  // Cache on the ORIGINAL cookie value, not a refreshed one — the
  // refreshed-token responses above are never cached at all, since
  // they're rare enough that the cache's only real job (dedupe rapid
  // navigation by the same still-valid session) doesn't apply to them.
  meCache.set(cacheKey, { me: first.me, expiresAt: Date.now() + ME_CACHE_TTL_MS });
  pruneMeCache();

  return first.state;
}

function setCookieHeaders(setCookies: string[]): Headers {
  const headers = new Headers();
  for (const setCookie of setCookies) headers.append("Set-Cookie", setCookie);
  return headers;
}

/**
 * Wrap a loader's normal return value with this whenever `auth` came from
 * fetchAuthState and might carry refreshedSetCookies — a plain `return
 * value` drops them silently, and the browser is left holding an access
 * token cookie that's already gone and a refresh token that's already
 * been consumed server-side, so the *next* navigation has nothing left to
 * refresh with. A `data()` and a `Response.json()` are (unlike a plain
 * value) validated to have compatible header behavior across every route
 * export React Router calls a loader's result from (loader, action,
 * headers), which is why this uses the framework's own helper instead of
 * constructing a Response by hand.
 *
 * A no-op — returns `value` itself — when there's nothing to forward, so
 * every loader can wrap its return unconditionally rather than branching
 * on whether a refresh happened.
 */
export function applyAuthCookies<T>(auth: AuthState, value: T) {
  // Not gated on status: a rotation that happened while the verdict came
  // back "anonymous" still has to reach the browser, or it keeps
  // presenting the revoked token — see refreshedSetCookies.
  if (!auth.refreshedSetCookies?.length) {
    return value;
  }
  return data(value, { headers: setCookieHeaders(auth.refreshedSetCookies) });
}

/** Same idea as applyAuthCookies, for the `throw redirect(...)` shape a
 * few loaders use instead of returning data — e.g. AccountLayout
 * redirecting a staff session into the backoffice. Rare in practice (a
 * refresh only just happened, so the same request is almost always about
 * to render *something* for the now-authenticated visitor), but a
 * redirect that silently drops the new cookies is exactly the bug this
 * whole mechanism exists to close. */
export function redirectWithAuthCookies(
  auth: AuthState,
  url: string,
  init?: number | ResponseInit,
) {
  if (!auth.refreshedSetCookies?.length) {
    return redirect(url, init);
  }
  const headers = setCookieHeaders(auth.refreshedSetCookies);
  const base = typeof init === "number" ? { status: init } : (init ?? {});
  if (base.headers) {
    new Headers(base.headers).forEach((value, key) => headers.append(key, value));
  }
  return redirect(url, { ...base, headers });
}

/**
 * Server-side (loader) equivalent of GET /auth/me. Forwards the incoming
 * request's cookies manually — server-to-server fetch calls don't carry
 * the browser's cookie jar automatically the way the client-side axios
 * instance does.
 *
 * Collapses `unavailable` into null, so it suits callers that only want
 * to know whether to render a signed-in header. Anything that redirects
 * on the answer should use fetchAuthState instead and handle an outage
 * on its own terms.
 */
export async function fetchMeFromRequest(request: Request): Promise<Me | null> {
  return (await fetchAuthState(request)).me;
}

/**
 * Turns an unreachable backend into a 503 for the nearest ErrorBoundary.
 *
 * Call this in any loader that would otherwise redirect on a missing
 * session. A redirect is the wrong move during an outage: it throws away
 * the URL the user was on and sends them to a login form that cannot
 * work either, so the visible symptom of "backend restarted" becomes
 * "I was logged out". A 503 keeps them where they are and lets them
 * retry once the backend answers again.
 */
export function assertBackendReachable(auth: AuthState): void {
  if (auth.status === "unavailable") {
    throw new Response("Backend unreachable", {
      status: 503,
      statusText: "Service Unavailable",
    });
  }

  if (auth.status === "network_blocked") {
    // 451 rather than 403: the route's own ErrorBoundary needs to tell
    // "this network is refused" apart from "you lack the permission",
    // and 403 is already the second of those everywhere else.
    throw new Response(
      JSON.stringify({
        clientIp: auth.clientIp,
        bypassAvailable: auth.bypassAvailable,
      }),
      { status: 451, statusText: "Network Not Allowed" },
    );
  }
}

export function isInternalUser(me: Me | null): boolean {
  return !!me?.roles?.some((role) => role.is_internal);
}

export function isCustomerUser(me: Me | null): boolean {
  return !!me?.roles?.some((role) => !role.is_internal);
}

// The public storefront config is identical for every visitor and changes
// only when an admin saves it, so it's cached process-wide rather than
// re-fetched per navigation. Same bounded-staleness reasoning as meCache:
// a freshly toggled onboarding flag takes up to the TTL to take effect.
const CONFIG_CACHE_TTL_MS = 30_000;
let onboardingEnabledCache: { value: boolean; expiresAt: number } | null = null;

async function isOnboardingEnabled(): Promise<boolean> {
  if (onboardingEnabledCache && onboardingEnabledCache.expiresAt > Date.now()) {
    return onboardingEnabledCache.value;
  }

  try {
    const response = await fetch(`${API_URL}/store-front-config/public`);
    if (!response.ok) return false;

    const body = (await response.json()) as Envelope<{
      onboarding_enabled?: boolean;
    }>;
    const value = Boolean(body.data?.onboarding_enabled);
    onboardingEnabledCache = {
      value,
      expiresAt: Date.now() + CONFIG_CACHE_TTL_MS,
    };
    return value;
  } catch {
    // Never trap someone in a flow because a request hiccuped.
    return false;
  }
}

/**
 * Whether this customer still owes us the onboarding flow.
 *
 * Takes the `me` the caller already has rather than fetching anything
 * about the user: GET /auth/me is requested with `include_settings`, so
 * the onboarding state arrives joined into a response that every loader
 * fetches anyway (and which meCache dedupes across navigations). Checking
 * this therefore costs no request at all in the common case — only the
 * config lookup can miss, and that's cached process-wide.
 *
 * "triggered" means shown but abandoned mid-way, which is deliberately NOT
 * resolved — that customer should land back in the flow.
 */
export async function shouldRunOnboarding(me: Me | null): Promise<boolean> {
  if (!isCustomerUser(me)) return false;
  if (!(await isOnboardingEnabled())) return false;

  // Absent (older backend) counts as not completed — err toward showing
  // the flow rather than silently skipping it.
  return me?.on_boarding_completed !== true;
}
