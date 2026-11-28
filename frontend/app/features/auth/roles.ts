import type { Me } from "./api";

/** Client-safe twins of `isInternalUser`/`isCustomerUser` in
 * lib/auth.server.ts — that module is server-only (`.server.ts`), so it
 * can't be imported from a component. Same rule, same source of truth
 * (Role.is_internal), deliberately duplicated rather than moved: the
 * loader versions run before hydration and must stay server-side.
 *
 * These are NOT mutually exclusive. A single account can hold both an
 * internal and an external role, in which case it is legitimately both —
 * `assertUserAllowedForLoginWithScope` on the backend lets such a user
 * sign in to either app. Only ever test the one you actually mean. */
export function isInternalMe(me: Me | null): boolean {
  return !!me?.roles?.some((role) => role.is_internal);
}

export function isCustomerMe(me: Me | null): boolean {
  return !!me?.roles?.some((role) => !role.is_internal);
}

/** Signed in, but with no customer role at all — a staff-only account
 * browsing the storefront.
 *
 * This is the case worth naming: every /compte route and every
 * /wishlist/me endpoint is customer-scoped, so offering such a user "Mon
 * compte" or a favourites heart leads somewhere they cannot go. They're
 * genuinely signed in though, so treating them as a guest would be just
 * as wrong — hence a third state rather than a boolean. */
export function isStaffOnlyMe(me: Me | null): boolean {
  return isInternalMe(me) && !isCustomerMe(me);
}

export type StorefrontAudience = "guest" | "customer" | "staff";

export function resolveStorefrontAudience(me: Me | null): StorefrontAudience {
  if (!me) return "guest";
  if (isCustomerMe(me)) return "customer";

  // "staff" is only ever claimed from a positive signal — an actual
  // internal role. It used to be the fallback for "signed in but no roles
  // visible", on the reasoning that customer-scoped routes wouldn't work
  // for such an account either. That inference was wrong in the one
  // direction that matters: absent roles are far more often a *loading or
  // payload* problem than a real staff account, and the fallback put a
  // "Retour au backoffice" link in front of ordinary customers who had no
  // backoffice access at all. (For a long time that was every customer —
  // GET /auth/me silently dropped the roles relation entirely.)
  //
  // Guessing wrong toward "customer" shows a signed-in shopper their own
  // account links; guessing wrong toward "staff" advertises an admin area
  // they cannot open. Only the first is recoverable, so absence resolves
  // to customer.
  if (isInternalMe(me)) return "staff";
  return "customer";
}
