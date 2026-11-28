import { SetMetadata } from '@nestjs/common';

export const BACKOFFICE_NETWORK_KEY = 'backoffice_network_gate';

export interface BackofficeNetworkOptions {
  /**
   * How to refuse.
   *
   * `throw` answers with a 403 carrying the structured block payload —
   * right for an XHR login, where the client renders the message.
   *
   * `redirect` sends the browser to the OAuth error page instead. An
   * OAuth callback is a top-level navigation, so a JSON error body would
   * land the visitor on a raw API response with no page and nothing to
   * act on. The provider name is needed to build that URL.
   */
  onRefusal?: 'throw' | 'redirect';
  oauthProvider?: string;
}

/**
 * Requires the caller to be on an allowed network *if* they turn out to
 * be staff.
 *
 * Put this on any route that can mint a staff session. The global
 * BackofficeIpGuard covers every already-authenticated request, but a
 * login route is `@Public()` — the JWT guard is skipped, so at global
 * guard time there is no user to judge yet. This runs inside the route's
 * own guard chain, after the strategy has resolved who is signing in.
 */
export const RequireBackofficeNetwork = (
  options: BackofficeNetworkOptions = {},
) => SetMetadata(BACKOFFICE_NETWORK_KEY, { onRefusal: 'throw', ...options });
