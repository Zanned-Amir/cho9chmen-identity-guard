import { SetMetadata } from '@nestjs/common';
import type { Action } from 'src/modules/identity/auth/types/auth.types';
import type { ApiKeyResource } from '../types/api-key.types';

/** Marks a route as authenticated by an API key rather than by a
 * staff/customer session. Read by GlobalGuard to pick the partner chain. */
export const API_KEY_AUTH_METADATA = 'api_key_auth';

/** The grant a route requires. Its own metadata key, separate from
 * PERMISSIONS_KEY, so a partner grant can never satisfy an internal
 * permission check or the other way round. */
export const API_KEY_PERMISSIONS_METADATA = 'api_key_permissions';

export interface ApiKeyPermissionRequirement {
  resource: ApiKeyResource;
  actions: Action[];
}

/**
 * Put this on a partner controller (or a single route).
 *
 * Note it is NOT `@Public()`. That decorator makes JwtAuthGuard return
 * early without populating `request.user`, which is what once left
 * MaintenanceGuard unable to recognise a staff session on upload routes.
 * A partner route is not public — it is authenticated by a different
 * credential — so it gets its own marker and its own chain.
 */
export const ApiKeyAuth = () => SetMetadata(API_KEY_AUTH_METADATA, true);

/**
 * Declares what a partner key must hold to call this route.
 *
 * Required on every external route: ApiKeyGuard refuses
 * anything under the partner chain that carries no requirement, so
 * forgetting this decorator produces a 403, never an open data feed.
 * The capability registry reads this same metadata, so declaring it here
 * is also what makes the route appear in the admin UI's grant matrix —
 * there is no second list to keep in sync.
 */
export const ApiKeyPermissions = (
  permissions: ApiKeyPermissionRequirement[],
) => SetMetadata(API_KEY_PERMISSIONS_METADATA, permissions);

/** Single-grant shorthand: `@ApiKeyPermission(API_KEY_RESOURCE.status, ACTION.read)`. */
export const ApiKeyPermission = (
  resource: ApiKeyResource,
  ...actions: Action[]
) => ApiKeyPermissions([{ resource, actions }]);
