import { useEffect, useRef, useState } from "react";
import {
  Outlet,
  isRouteErrorResponse,
  useLocation,
  useRevalidator,
} from "react-router";
import { PlugZap, ShieldAlert, TriangleAlert, Wrench } from "lucide-react";
import { ErrorPage } from "@/components/common/ErrorPage";
import { BackofficeBypassPrompt } from "@/features/backoffice/components/BackofficeBypassPrompt";
import { BackofficeMaintenanceLock } from "@/features/backoffice/components/BackofficeMaintenanceLock";
import { AdminSidebar } from "@/features/backoffice/components/AdminSideBar";
import { AdminTopbar } from "@/features/backoffice/components/AdminTopBar";
import { AdminBottomNav } from "@/features/backoffice/components/AdminBottomNav";
import { AdminPageChromeProvider } from "@/features/backoffice/components/AdminPageChrome";
import {
  applyAuthCookies,
  assertBackendReachable,
  fetchAuthState,
  isInternalUser,
  redirectWithAuthCookies,
} from "@/lib/auth.server";
import { useAuthStore } from "@/features/auth/store";
import { useScrollReset } from "@/lib/use-scroll-reset";
import { useScrollToFormErrors } from "@/lib/use-scroll-to-form-errors";
import { usePublicStoreConfig } from "@/features/config/hooks";
import type { Route } from "./+types/BackofficeLayout";
import { privateMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

/** Every page under this layout is private: kept out of search results,
 * with no canonical, whether or not the page sets its own meta. */
export function meta() {
  return privateMeta();
}

export async function loader({ request }: Route.LoaderArgs) {
  const auth = await fetchAuthState(request);

  // Before the session verdict, because an unreachable backend has no
  // verdict to give. This used to fall through as "not internal" and
  // redirect to the login page, so restarting the API logged every admin
  // out of whatever page they were on.
  assertBackendReachable(auth);

  if (!isInternalUser(auth.me)) {
    // Carries the reason: a signed-in customer who reaches /backoffice is
    // bounced here, and a bare redirect made that look like the login had
    // silently failed — they are signed in, just not as staff.
    // Carries any rotation that happened while answering — see
    // redirectWithAuthCookies.
    throw redirectWithAuthCookies(
      auth,
      auth.me
        ? "/backoffice/auth/login?denied=not_staff"
        : "/backoffice/auth/login",
    );
  }

  return applyAuthCookies(auth, { me: auth.me });
}

export default function BackofficeLayout({ loaderData }: Route.ComponentProps) {
  const setMe = useAuthStore((state) => state.setMe);

  // Same reason as the storefront: <main> is the scroll panel here, and
  // ScrollRestoration only moves the window, which never scrolls.
  const scrollRef = useRef<HTMLElement>(null);
  useScrollReset(scrollRef);
  useScrollToFormErrors();

  // The sidebar is a permanent column from `lg` up and a drawer below it.
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  // Closed by any navigation, not only the ones made from inside it: the
  // back gesture and a link on the page itself leave it open otherwise,
  // covering the page it just moved to. Adjusted during render rather
  // than in an effect — React's own way of reacting to a changed value,
  // and it avoids the extra pass an effect would cost on every route.
  const [lastPath, setLastPath] = useState(location.pathname);
  if (location.pathname !== lastPath) {
    setLastPath(location.pathname);
    if (menuOpen) setMenuOpen(false);
  }

  // Escape closes it, as it does every other overlay here.
  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  useEffect(() => {
    setMe(loaderData.me);
  }, [loaderData.me, setMe]);

  // The public config, not the privileged one — every signed-in staff
  // member should see this regardless of whether their role happens to
  // hold config:manage, and it's the exact same flag/message the
  // storefront's own maintenance page (StorefrontLayout) already reads.
  const { data: storeConfig } = usePublicStoreConfig();

  // maintenance_blocks_backoffice is the escalation on top of
  // is_under_maintenance: by default the backoffice keeps working while
  // maintenance is on (MaintenanceGuard exempts staff, banner below just
  // says why the storefront looks down) — this flag is the opt-in for a
  // bigger situation where staff writing concurrently is itself the risk,
  // and takes over the whole backoffice the same way the storefront's own
  // MaintenancePage does, not just a warning banner.
  if (storeConfig?.is_under_maintenance && storeConfig.maintenance_blocks_backoffice) {
    return <BackofficeMaintenanceLock message={storeConfig.maintenance_message} />;
  }

  return (
    <AdminPageChromeProvider>
    <div className="flex h-screen overflow-hidden bg-background-subtle">
      {/* No visibleItems prop — AdminSidebar filters against the current
          user's CASL ability on its own (NAV_ITEM_PERMISSION), so this
          list no longer needs to be kept in sync by hand (it had drifted:
          "analytics" and "tracking" were both missing from it, silently
          unreachable from the sidebar even for a role with real access). */}
      {/* Mounted on every backoffice page so the shortcut works before
          anything is blocked — someone heading out of the office can arm
          the grant while still on the allowed network. */}
      <BackofficeBypassPrompt />

      {/* Permanent from `lg` up. Below that the same component renders
          inside the drawer below, so the two can never drift apart. */}
      <div className="hidden lg:flex">
        <AdminSidebar />
      </div>

      {/* The drawer. Rendered rather than hidden so it can animate, and
          `inert`-by-pointer-events when closed so nothing behind it is
          blocked. */}
      <div
        className={cn(
          "fixed inset-0 z-50 lg:hidden",
          menuOpen ? "pointer-events-auto" : "pointer-events-none",
        )}
        aria-hidden={!menuOpen}
      >
        <button
          type="button"
          aria-label="Fermer le menu"
          onClick={() => setMenuOpen(false)}
          className={cn(
            "absolute inset-0 bg-black/40 transition-opacity duration-200",
            menuOpen ? "opacity-100" : "opacity-0",
          )}
          tabIndex={menuOpen ? 0 : -1}
        />
        <div
          className={cn(
            "absolute inset-y-0 left-0 transition-transform duration-200 ease-out",
            menuOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <AdminSidebar onNavigate={() => setMenuOpen(false)} />
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {/* Only reachable when maintenance is on and NOT also blocking the
            backoffice (that combination returns BackofficeMaintenanceLock
            above instead) — so "reste pleinement fonctionnel" is always
            true whenever this actually renders. A heads-up, not a warning:
            just so an admin mid-shift knows why the storefront looks down
            to customers right now. */}
        {storeConfig?.is_under_maintenance && (
          <div className="flex shrink-0 items-center justify-center gap-2 bg-amber-50 px-4 py-2 text-caption font-medium text-amber-700">
            <Wrench className="size-3.5 shrink-0" />
            Mode maintenance actif : la boutique est indisponible pour les clients. Le back-office reste pleinement fonctionnel.
          </div>
        )}
        <AdminTopbar onOpenMenu={() => setMenuOpen(true)} />
        {/* `overflow-y-auto` alone would make the browser compute
            overflow-x as auto too (CSS spec quirk: an axis left
            `visible` while the other isn't visible/clip resolves to
            auto) — explicit overflow-x-hidden keeps this a vertical-only
            scroll panel, not a second horizontal scrollbar. */}
        <main
          ref={scrollRef}
          className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto"
        >
          <Outlet />
        </main>

        <AdminBottomNav
          currentPath={location.pathname}
          onMoreClick={() => setMenuOpen(true)}
        />
      </div>
    </div>
    </AdminPageChromeProvider>
  );
}

/**
 * Keeps a backend outage inside the backoffice instead of letting the
 * root boundary render a generic "Retour à l'accueil" 500 — which, from
 * an admin's point of view, is indistinguishable from being signed out.
 *
 * The retry revalidates the current route rather than reloading the page,
 * so a backend that has come back drops the admin straight onto the page
 * they were already on.
 */
export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const revalidator = useRevalidator();
  const isRouteError = isRouteErrorResponse(error);
  const isOffline = isRouteError && error.status === 503;
  const isNetworkBlocked = isRouteError && error.status === 451;
  const status = isRouteError ? error.status : 500;
  const retrying = revalidator.state === "loading";

  // The 451 body carries the caller's address and whether a bypass code
  // even exists, so the prompt can say something useful instead of just
  // refusing.
  const blockedDetail = (() => {
    if (!isNetworkBlocked) return null;
    try {
      return JSON.parse(String(error.data)) as {
        clientIp?: string | null;
        bypassAvailable?: boolean;
      };
    } catch {
      return {};
    }
  })();

  if (isNetworkBlocked) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background-subtle px-4">
        <ErrorPage
          variant="403"
          icon={ShieldAlert}
          code="451"
          title="Réseau non autorisé"
          description="Le backoffice n'est accessible que depuis les réseaux autorisés. Saisissez le code d'accès développeur pour débloquer ce navigateur."
          primaryLabel="Retour à la boutique"
          onPrimaryAction={() => {
            window.location.href = "/";
          }}
        />
        <BackofficeBypassPrompt
          defaultOpen
          clientIp={blockedDetail?.clientIp ?? null}
          bypassAvailable={blockedDetail?.bypassAvailable !== false}
        />
      </div>
    );
  }

  // Anything that isn't an outage still gets handled here rather than
  // re-thrown: a throw during render of an error boundary escapes to the
  // root one, and the admin would lose the backoffice framing for what
  // may be a perfectly ordinary 404.
  return (
    <ErrorPage
      variant={status === 404 ? "404" : "500"}
      icon={isOffline ? PlugZap : TriangleAlert}
      code={String(status)}
      title={
        isOffline ? "Connexion au serveur perdue" : "Une erreur est survenue"
      }
      description={
        isOffline
          ? "Le backoffice n'arrive plus à joindre le serveur. Votre session est toujours valide, réessayez dans un instant."
          : "Quelque chose s'est mal passé. Réessayez, ou revenez à la page précédente."
      }
      primaryLabel={retrying ? "Nouvelle tentative…" : "Réessayer"}
      onPrimaryAction={() => revalidator.revalidate()}
      secondaryLabel="Page précédente"
      onSecondaryAction={() => window.history.back()}
    />
  );
}
