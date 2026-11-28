import { AbilityBuilder, createMongoAbility, type MongoAbility } from "@casl/ability";
import type { Me } from "./api";

export type AppAbility = MongoAbility<[string, string]>;

/**
 * Builds a CASL ability from the current user's role permissions.
 *
 * Backend permission strings are "resource:action" (see
 * backend/src/modules/identity/auth/types/auth.types.ts RESSOURCE/ACTION),
 * e.g. "orders:read", "product:manage". CASL treats `manage` and the `all`
 * subject as built-in wildcards — a role holding "orders:manage" makes
 * `ability.can("read", "orders")` true here for free.
 *
 * IMPORTANT: this is a UI convenience only. The backend's
 * AuthorizationService does an exact "${resource}:${action}" string match
 * with no wildcard expansion — it remains the real security boundary.
 * Never rely on this ability alone to gate a sensitive action; the API
 * call itself is always re-checked server-side.
 */
export function buildAbilityFor(user: Me | null): AppAbility {
  const { can, build } = new AbilityBuilder<AppAbility>(createMongoAbility);

  const permissions = user?.roles?.flatMap((role) => role.permissions ?? []) ?? [];

  for (const permission of permissions) {
    const [resource, action] = permission.split(":");
    if (resource && action) {
      can(action, resource);
    }
  }

  return build();
}
