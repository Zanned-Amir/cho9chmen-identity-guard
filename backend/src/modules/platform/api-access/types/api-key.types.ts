import { ACTION, type Action } from 'src/modules/identity/auth/types/auth.types';
import { AppException } from 'src/common/errors/app.exception';
import { ERROR_CODE } from 'src/common/errors/error-codes';

/**
 * What a partner key is allowed to be *about*.
 *
 * Deliberately its own vocabulary rather than the internal RESSOURCE
 * enum, even though the `{ resource, actions }` shape is identical and
 * the admin UI renders both with the same matrix.
 *
 * RESSOURCE includes users, roles, sessions, m2fa and maintenance_config.
 * Reusing it would mean the key-editing screen could render a checkbox
 * reading "grant this partner roles:manage" — deny-by-default would still
 * refuse it at runtime, but the UI should not be *able* to offer it. With a separate list,
 * granting a partner anything internal isn't a thing you decline to do,
 * it's a thing that cannot be expressed.
 *
 * Adding an entry here is the deliberate act of opening a new surface to
 * third parties. Do it only alongside a partner controller that exposes
 * its own DTOs.
 */
export const API_KEY_RESOURCE = {
  /** Example surface — GET /external/v1/status. Replace or extend with
   * your own partner-facing resources. */
  status: 'status',
  /** POST /external/v1/scans: banks and telcos scanning messages for their customers. */
  scan: 'scan',
} as const;

export type ApiKeyResource =
  (typeof API_KEY_RESOURCE)[keyof typeof API_KEY_RESOURCE];

/**
 * Which actions each partner resource may even be asked to perform — the
 * admin UI builds its checkboxes from this, so `status:delete` is not a
 * grant that was withheld, it is one that does not exist.
 *
 * ACTION.manage is absent everywhere on purpose: it is the wildcard, and
 * a wildcard is precisely what you never want on a credential handed to
 * someone outside the company. Grant explicit actions or none.
 *
 * Read-only throughout for now. A partner that later needs to write gets
 * a new action here and its own review — it should never arrive by
 * accident because `manage` was convenient.
 */
export const API_KEY_CAPABILITIES: Record<ApiKeyResource, Action[]> = {
  [API_KEY_RESOURCE.status]: [ACTION.read],
  [API_KEY_RESOURCE.scan]: [ACTION.create, ACTION.read],
};

/**
 * What each grant means, for the admin UI — for grants the endpoint list
 * alone doesn't explain (e.g. one that enriches responses rather than
 * unlocking routes).
 */
export const API_KEY_CAPABILITY_DESCRIPTIONS: Partial<
  Record<ApiKeyResource, string>
> = {};

/**
 * Refuses unless the key carries every grant the route declares.
 *
 * A pure function rather than a guard of its own: it needs no request,
 * no Redis and no DI, so keeping it here makes it testable on its own and
 * leaves the guard with nothing but orchestration.
 *
 * **Fails closed.** `required` being empty is a refusal, not a pass — a
 * route on the API-key chain that declares no permission is refused
 * outright. That is the most valuable property here: a developer who adds
 * an external endpoint and forgets the decorator gets a 403, not a
 * silently public data feed.
 */
export function assertApiKeyGrants(
  required: { resource: ApiKeyResource; actions: Action[] }[] | undefined,
  granted: ApiKeyPermission[] | undefined,
): void {
  if (!required?.length) {
    throw AppException.forbidden(ERROR_CODE.API_KEY_ROUTE_NOT_CONFIGURED);
  }

  for (const requirement of required) {
    const match = granted?.find(
      (grant) => grant.resource === requirement.resource,
    );

    // Every action the route asks for must be present: a route needing
    // two is asking for both, not either.
    const missing = requirement.actions.filter(
      (action) => !match?.actions?.includes(action),
    );

    if (missing.length > 0) {
      // Names what is missing, so the consumer's own engineers can fix it
      // from the response instead of it becoming an email.
      throw AppException.forbidden(ERROR_CODE.API_KEY_SCOPE_FORBIDDEN, {
        resource: requirement.resource,
        actions: missing,
      });
    }
  }
}

/** Whether a key carries a given grant. One place, so the guards and the
 * enrichment checks cannot disagree about what "has permission" means. */
export function apiKeyHasPermission(
  permissions: ApiKeyPermission[] | undefined,
  resource: ApiKeyResource,
  action: Action,
): boolean {
  return Boolean(
    permissions?.some(
      (grant) => grant.resource === resource && grant.actions.includes(action),
    ),
  );
}

/** One `{ resource, actions }` grant, as stored on a key and as required
 * by an endpoint. Same shape as PermissionRequirement so the admin UI and
 * the guards read alike. */
export interface ApiKeyPermission {
  resource: ApiKeyResource;
  actions: Action[];
}

export const API_KEY_STATUS = {
  /** Usable. */
  active: 'active',
  /** Reversibly switched off — the row and its stats survive. */
  disabled: 'disabled',
  /** Permanently dead. Kept as a row so its usage history stays readable
   * and so a partner still calling with it can be identified. */
  revoked: 'revoked',
} as const;

export type ApiKeyStatus =
  (typeof API_KEY_STATUS)[keyof typeof API_KEY_STATUS];

/**
 * Key wire format: `app_live_<keyId>_<secret>`.
 *
 * The prefix makes a leaked key greppable in logs and registrable with
 * GitHub's secret-scanning partner programme, so a key pasted into a
 * public repository can be reported back automatically. The embedded
 * keyId means verification fetches one row instead of comparing the
 * presented secret against every stored hash.
 */
export const API_KEY_PREFIX = {
  live: 'app_live',
  test: 'app_test',
} as const;

export type ApiKeyEnvironment = keyof typeof API_KEY_PREFIX;

/** Bytes of randomness in the secret half. 32 bytes is 256 bits — far
 * past anything brute-forceable, which is also why the stored hash is a
 * fast one (see ApiKeyService.hashSecret). */
export const API_KEY_SECRET_BYTES = 32;

/**
 * Hard ceiling on how long a key may live, and the presets the admin UI
 * offers.
 *
 * There is deliberately no "never expires": a credential held by someone
 * outside the company should come up for renewal on a schedule, and an
 * open-ended key is the one nobody ever revisits. The server enforces the
 * cap regardless of what the UI sends.
 */
export const MAX_API_KEY_LIFETIME_DAYS = 365;
export const DEFAULT_API_KEY_LIFETIME_DAYS = 90;

/** Offered as a choice of duration, not a calendar date — an admin thinks
 * "three months", not "26/09/2026". */
export const API_KEY_LIFETIME_PRESETS = [30, 90, 180, 365] as const;

/** Public identifier half, long enough not to collide. */
export const API_KEY_ID_BYTES = 8;
