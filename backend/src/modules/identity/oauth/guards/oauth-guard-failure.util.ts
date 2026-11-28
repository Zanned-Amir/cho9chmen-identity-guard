import { HttpException, Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import type { OAUTH_PROVIDER, OAuthFailureMarker } from '../types/outh.type';
import { PENDING_OAUTH_REDIRECT } from 'src/common/constants/oauth-redirect.constant';

const logger = new Logger('OAuthGuardFailure');

// Anything the app itself threw with a 4xx status already carries curated,
// user-safe copy (see OauthService.verifyOAuthAccount /
// UsersService.createOAuthUser — "Email not verified by OAuth provider",
// "OAuth account already linked to another user", "Invalid or expired
// link token"). A 5xx, or anything that isn't an HttpException at all
// (a raw DB error, an unexpected throw), is exactly what
// AllExceptionsFilter already refuses to expose to a client — the same
// rule applies here.
function resolveFailureReason(err: unknown, info: unknown): string {
  if (err instanceof HttpException && err.getStatus() < 500) {
    return err.message;
  }

  // No error thrown at all means Passport itself refused before our
  // strategy ever ran — most commonly the visitor hit "Cancel" on the
  // provider's consent screen, which arrives as `info.message` rather
  // than an exception.
  const infoMessage =
    info && typeof info === 'object' && 'message' in info
      ? String((info as { message: unknown }).message)
      : null;
  if (infoMessage === 'access_denied' || infoMessage === 'user_denied') {
    return 'Connexion annulée.';
  }

  // Everything else falls back to this one generic message — which means
  // without logging it here, the *actual* cause (a reused/expired
  // authorization code, a Google API hiccup, a raw DB error, …) is gone
  // for good the moment the redirect fires. This is the only place that
  // ever sees the real `err`/`info` for that case.
  logger.error(
    `Unexpected OAuth failure — err: ${
      err instanceof Error ? `${err.name}: ${err.message}` : JSON.stringify(err)
    }; info: ${JSON.stringify(info)}`,
    err instanceof Error ? err.stack : undefined,
  );

  return 'Une erreur est survenue. Réessayez.';
}

/**
 * Turns a failed OAuth attempt into a redirect back to the same
 * oauth-callback route the success path uses, carrying `?error=` +
 * `?reason=` instead of session cookies — called from each provider
 * guard's `handleRequest` override.
 *
 * No dedicated failure page: OAuthCallbackPage already had to handle a
 * provider-side `?error=` (consent denied) from day one, so a guard-level
 * failure just reuses that exact same handling — a toast with the reason
 * and back to /auth/login — rather than a separate dead-end error screen
 * a visitor can't easily get past.
 *
 * Why this can't just throw like everything else in the app: Nest's
 * default `AuthGuard.handleRequest` throws `err ?? new
 * UnauthorizedException()` on failure, which the global
 * AllExceptionsFilter turns into a raw JSON error body — on the API's own
 * domain, with no page, no branding, nothing a visitor can act on. That
 * filter also always calls `response.status(status).json(...)`, which
 * would overwrite any redirect status we set beforehand — so routing
 * around it isn't possible from inside a thrown exception.
 *
 * Instead this sets the redirect status + Location header directly and
 * returns a fake "user" marker (OAuthFailureMarker) rather than throwing.
 * The guard's `canActivate` then resolves truthy, Nest proceeds to the
 * controller as normal, and the controller — seeing the marker via
 * `@CurrentUser()` — returns immediately without doing any login work.
 * That plain `return` flows through ResponseInterceptor exactly like the
 * success path already does (see OauthService.oAuthCallBack), which is
 * what lets the 302 we set here actually reach the browser intact.
 */
export function handleOAuthGuardFailure(
  configService: ConfigService,
  provider: OAUTH_PROVIDER,
  err: unknown,
  info: unknown,
  response: Response,
): OAuthFailureMarker {
  const host = configService.getOrThrow<string>('FRONTEND_URL');
  const reason = resolveFailureReason(err, info);
  const target = `${host}/auth/oauth-callback?error=oauth_failed&provider=${provider}&reason=${encodeURIComponent(reason)}`;

  // Stashed on the request rather than applied here, because this runs
  // inside a guard — before the handler — and Nest sets the route's
  // default status (200 for a GET) on its way to sending the response,
  // wiping any status a guard had set. The success path gets away with
  // `res.status(302)` only because it runs inside the handler, after
  // that. ResponseInterceptor applies this just before the send, which
  // is the same moment.
  (response.req as { [PENDING_OAUTH_REDIRECT]?: string })[
    PENDING_OAUTH_REDIRECT
  ] = target;
  response.location(target);

  return { __oauth_failed: true, provider, reason };
}
