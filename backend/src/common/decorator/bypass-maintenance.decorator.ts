import { SetMetadata } from '@nestjs/common';

export const BYPASS_MAINTENANCE_KEY = 'bypassMaintenance';

/**
 * Exempts a route (or every route on a controller) from MaintenanceGuard's
 * write-blocking. Reserved for the handful of things that must keep
 * working even while the store is read-only: authentication (a staff
 * member mid-M2FA who suddenly can't POST their code would be locked out
 * of the very account that could turn maintenance back off) and the
 * maintenance toggle itself.
 *
 * Everything else stays blocked on purpose — this is an escape hatch for
 * access control, not a way to keep a feature "mostly working" during
 * maintenance. In particular, a route staff need mid-edit that's also
 * @Public() (reused by anonymous storefront traffic) is not what this is
 * for — that's MaintenanceGuard's own job to recognize via the caller's
 * token, not something to paper over per-route. See its class comment.
 */
export const BypassMaintenance = () => SetMetadata(BYPASS_MAINTENANCE_KEY, true);
