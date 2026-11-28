import { useEffect, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { useAppAbility } from "../AbilityContext";
import { useAuthStore } from "../store";

export interface RequirePermissionProps {
  action: string;
  /** One resource, or several of which any one is enough — for a page
   * whose permission is moving and whose old grant must keep working
   * until every role carries the new one. */
  resource: string | string[];
  children: ReactNode;
}

/**
 * Fine-grained, per-page CASL gate for backoffice routes that need a
 * specific resource:action permission beyond the coarse "is an internal
 * user" check already enforced by BackofficeLayout's loader. Redirects to
 * the existing /403 page on failure.
 *
 * On a hard refresh, BackofficeLayout's loader already has the real `me`
 * (server-fetched), but it only reaches the client's global auth store via
 * a `useEffect` — one commit cycle after this component's own first
 * render. On that first render the store's `me` is still its initial
 * `null`, so AbilityProvider builds a genuinely empty ability, `allowed`
 * comes back false for a real, permitted user, and this component's own
 * effect (a descendant, so its effects flush before BackofficeLayout's)
 * fires the /403 redirect before setMe ever runs. Gating on
 * status !== "idle" (auth store's own "not determined yet" state) closes
 * that window — never evaluate/redirect until the real me has actually
 * landed in the store.
 */
export function RequirePermission({
  action,
  resource,
  children,
}: RequirePermissionProps) {
  const ability = useAppAbility();
  const navigate = useNavigate();
  const authStatus = useAuthStore((state) => state.status);
  const isAuthResolved = authStatus !== "idle";
  const resources = Array.isArray(resource) ? resource : [resource];
  const allowed =
    isAuthResolved && resources.some((entry) => ability.can(action, entry));

  useEffect(() => {
    if (isAuthResolved && !allowed) {
      navigate("/403", { replace: true });
    }
  }, [isAuthResolved, allowed, navigate]);

  if (!isAuthResolved) return null;
  if (!allowed) return null;

  return <>{children}</>;
}
