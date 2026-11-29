import { useEffect } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { Bell, Building2, FileBarChart, KeyRound, LayoutGrid, Laptop, LogOut, ShieldCheck, Users } from "lucide-react";
import { IdentityWallpaper } from "@/components/common/IdentityWallpaper";
import { Logo } from "@/components/ui";
import { useLogout } from "@/features/auth/hooks";
import { useAuthStore } from "@/features/auth/store";
import { useOrgStore } from "@/features/org/store";
import {
  applyAuthCookies,
  assertBackendReachable,
  fetchAuthState,
  redirectWithAuthCookies,
} from "@/lib/auth.server";
import { privateMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { AdminTopbar } from "@/features/backoffice/components/AdminTopBar";
import type { Route } from "./+types/OrgLayout";

export function meta() {
  return privateMeta();
}

export async function loader({ request }: Route.LoaderArgs) {
  const auth = await fetchAuthState(request);
  assertBackendReachable(auth);
  if (!auth.me) throw redirectWithAuthCookies(auth, "/org/auth/login");
  return applyAuthCookies(auth, { me: auth.me });
}

const NAV = [
  { to: "/org/overview", label: "Vue d'ensemble", icon: LayoutGrid },
  { to: "/org/insights", label: "Rapports", icon: FileBarChart },
  { to: "/org/protection", label: "Protection", icon: ShieldCheck },
  { to: "/org/enrollment", label: "Inscription des postes", icon: KeyRound },
  { to: "/org/members", label: "Membres", icon: Users },
  { to: "/org/devices", label: "Appareils", icon: Laptop },
  { to: "/org/notifications", label: "Notifications", icon: Bell },
];

/** Enterprise console: the company's IT admin configures how the guard protects its employees. */
export default function OrgLayout({ loaderData }: Route.ComponentProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const setMe = useAuthStore((state) => state.setMe);
  const me = useAuthStore((state) => state.me);
  const { organizationId, organizationName, clearOrganization } = useOrgStore();
  const logout = useLogout();

  useEffect(() => {
    setMe(loaderData.me);
  }, [loaderData.me, setMe]);

  useEffect(() => {
    if (organizationId == null) navigate("/org/select", { replace: true });
  }, [organizationId, navigate]);

  if (organizationId == null) return null;

  return (
    <div className="flex h-screen overflow-hidden bg-background-subtle">
      <aside className="relative hidden w-[248px] shrink-0 flex-col overflow-hidden bg-primary text-white lg:flex">
        <IdentityWallpaper className="opacity-90" />
        <div className="relative px-[18px] py-3">
          <Logo variant="lockup" theme="white" />
        </div>

        <div className="relative mx-[14px] mb-3 rounded-xl bg-white/10 px-3 py-2.5">
          <span className="text-overline uppercase text-navy-100">Entreprise</span>
          <p className="truncate text-body-sm font-semibold text-white">{organizationName}</p>
          <button
            type="button"
            onClick={() => {
              clearOrganization();
              navigate("/org/select");
            }}
            className="mt-1 inline-flex items-center gap-1 text-caption text-orange-300 hover:text-orange-200"
          >
            <Building2 className="size-3.5" />
            Changer d'entreprise
          </button>
        </div>

        <nav className="relative flex-1 px-[14px]">
          <ul className="flex flex-col gap-0.5">
            {NAV.map((item) => {
              const active = location.pathname.startsWith(item.to);
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    className={cn(
                      "relative flex items-center gap-3 rounded-md px-[10px] py-2.5 text-body font-heading transition-colors",
                      active ? "bg-background text-primary" : "text-navy-100 hover:bg-white/5 hover:text-white",
                    )}
                  >
                    {active && <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-sm bg-accent" />}
                    <item.icon className="size-[18px] shrink-0" />
                    {item.label}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="relative border-t border-white/10 px-[22px] py-3">
          <p className="truncate text-body-sm font-semibold text-white">{me?.full_name}</p>
          <p className="truncate text-caption text-navy-100">{me?.email}</p>
          <button
            type="button"
            onClick={() => logout.mutate(undefined, { onSettled: () => navigate("/org/auth/login") })}
            className="mt-2 inline-flex items-center gap-1.5 text-caption text-navy-100 hover:text-white"
          >
            <LogOut className="size-3.5" />
            Se déconnecter
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Phone and tablet: the sidebar becomes a top strip of tabs. */}
        <header className="relative overflow-hidden bg-primary lg:hidden">
          <IdentityWallpaper className="opacity-90" />
          <div className="relative flex items-center justify-between px-4 py-3">
            <Logo variant="lockup" theme="white" className="h-9" />
            <span className="truncate text-body-sm font-semibold text-white">{organizationName}</span>
          </div>
          <nav className="relative flex gap-1 overflow-x-auto px-3 pb-2">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={cn(
                  "whitespace-nowrap rounded-full px-3 py-1.5 text-label",
                  location.pathname.startsWith(item.to) ? "bg-white text-primary" : "text-navy-100",
                )}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </header>

        <AdminTopbar
          area="org"
          className="hidden lg:flex"
          extraMenuItems={[
            {
              label: "Changer d'entreprise",
              onClick: () => {
                clearOrganization();
                navigate("/org/select");
              },
            },
          ]}
        />
        <main className="min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
