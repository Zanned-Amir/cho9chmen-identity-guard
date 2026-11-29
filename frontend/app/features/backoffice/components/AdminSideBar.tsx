import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { APP_VERSION } from "@/lib/version";
import { Logo } from "@/components/ui/logo";
import { Avatar } from "@/components/ui/avatar";
import { NavLink, useLocation } from "react-router";
import { useAppAbility } from "@/features/auth/AbilityContext";
import { IdentityWallpaper } from "@/components/common/IdentityWallpaper";
import { BadgeCheck, BadgeDollarSign, Building2, FileBarChart, Inbox, LayoutGrid, MessageSquareWarning, MonitorSmartphone, Settings, SlidersHorizontal, UserCog } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ComponentType, SVGProps } from "react";

const navItemVariants = cva(
  "relative flex w-full items-center gap-3 rounded-md px-[10px] py-2.5 text-body font-heading transition-colors",
  {
    variants: {
      active: {
        true: "bg-background text-primary",
        false: "text-navy-100 hover:bg-white/5 hover:text-white",
      },
    },
    defaultVariants: {
      active: false,
    },
  },
);

type NavKey = "dashboard" | "reports" | "brands" | "policy" | "companies" | "pricing" | "requests" | "feedback" | "team" | "sessions" | "settings";

type SvgIconComponent = ComponentType<SVGProps<SVGSVGElement>>;

interface NavItem {
  key: NavKey;
  label: string;
  to: string;
  end?: boolean;
  icon: LucideIcon | SvgIconComponent;
}

interface AdminSidebarProps {
  userName?: string;
  userRole?: string;
  userAvatar?: string;
  className?: string;
  visibleItems?: NavKey[];
  /** Called after any navigation, so the phone drawer can close itself. */
  onNavigate?: () => void;
}

const navItems: NavItem[] = [
  { key: "dashboard", label: "Tableau de bord", to: "/backoffice/overview/dashboard", icon: LayoutGrid },
  { key: "reports", label: "Rapports mensuels", to: "/backoffice/shield/reports", icon: FileBarChart },
  { key: "brands", label: "Marques protégées", to: "/backoffice/shield/brands", icon: BadgeCheck },
  { key: "policy", label: "Politique du bouclier", to: "/backoffice/shield/policy", icon: SlidersHorizontal },
  { key: "companies", label: "Entreprises", to: "/backoffice/shield/companies", icon: Building2 },
  { key: "pricing", label: "Tarifs entreprise", to: "/backoffice/shield/pricing", icon: BadgeDollarSign },
  { key: "requests", label: "Demandes d'entreprise", to: "/backoffice/shield/company-requests", icon: Inbox },
  { key: "feedback", label: "Signalements d'erreur", to: "/backoffice/shield/feedback", icon: MessageSquareWarning },
  { key: "team", label: "Équipe & rôles", to: "/backoffice/team/members", icon: UserCog },
  { key: "sessions", label: "Sessions & appareils", to: "/backoffice/team/sessions", icon: MonitorSmartphone },
  { key: "settings", label: "Paramètres", to: "/backoffice/settings/profile", icon: Settings },
];

/** CASL "resource:action" that opens each section; shared with the bottom bar. */
export const NAV_ITEM_PERMISSION: Partial<Record<NavKey, { action: string; resource: string | string[] }>> = {
  dashboard: { action: "read", resource: "security" },
  brands: { action: "read", resource: "security" },
  policy: { action: "read", resource: "security" },
  feedback: { action: "read", resource: "security" },
  companies: { action: "read", resource: "security" },
  pricing: { action: "read", resource: "security" },
  reports: { action: "read", resource: "security" },
  requests: { action: "read", resource: "security" },
  team: { action: "read", resource: ["roles", "users"] },
  sessions: { action: "read", resource: "sessions" },
};

function isItemActive(key: NavKey, pathname: string) {
  switch (key) {
    case "dashboard":
      return pathname.startsWith("/backoffice/overview");
    case "brands":
      return pathname.startsWith("/backoffice/shield/brands");
    case "policy":
      return pathname.startsWith("/backoffice/shield/policy");
    case "reports":
      return pathname.startsWith("/backoffice/shield/reports");
    case "pricing":
      return pathname.startsWith("/backoffice/shield/pricing");
    case "companies":
      return pathname.startsWith("/backoffice/shield/companies");
    case "requests":
      return pathname.startsWith("/backoffice/shield/company-requests");
    case "feedback":
      return pathname.startsWith("/backoffice/shield/feedback");
    case "sessions":
      return pathname.startsWith("/backoffice/team/sessions");
    case "team":
      return pathname.startsWith("/backoffice/team") && !pathname.startsWith("/backoffice/team/sessions");
    case "settings":
      return pathname.startsWith("/backoffice/settings");
    default:
      return false;
  }
}

export function AdminSidebar({
  userName = "Admin",
  userRole = "Administrateur",
  userAvatar,
  className,
  visibleItems,
  onNavigate,
}: AdminSidebarProps) {
  const location = useLocation();
  const ability = useAppAbility();

  const filteredNavItems = navItems
    .filter((item) => !visibleItems?.length || visibleItems.includes(item.key))
    .filter((item) => {
      const permission = NAV_ITEM_PERMISSION[item.key];
      if (!permission) return true;
      const resources = Array.isArray(permission.resource) ? permission.resource : [permission.resource];
      return resources.some((resource) => ability.can(permission.action, resource));
    });

  // The logo goes to the first section this role can actually open, which
  // is the dashboard for almost everyone. Hardcoding the dashboard would
  // send a role without it to a page it gets bounced off, so "home" is
  // defined as the top of the menu they can see.
  const homeHref = filteredNavItems[0]?.to ?? "/backoffice/overview/dashboard";

  return (
    <aside
      className={cn(
        "relative flex h-full w-[248px] shrink-0 flex-col overflow-hidden bg-primary text-white",
        className,
      )}
    >
      <IdentityWallpaper className="opacity-90" />
      <div className="relative shrink-0 px-[18px] py-3">
        <NavLink
          to={homeHref}
          aria-label="Retour au tableau de bord"
          onClick={onNavigate}
          className="inline-flex rounded-lg outline-none transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <Logo variant="lockup" theme="white" />
        </NavLink>
      </div>

      <nav className="relative min-h-0 flex-1 overflow-y-auto px-[14px] py-1 scrollbar-hide">
        <ul className="flex flex-col gap-0.5">
          {filteredNavItems.map((item) => {
            const IconComponent = item.icon;
            const active = isItemActive(item.key, location.pathname);

            return (
              <li key={item.key}>
                <NavLink
                  to={item.to}
                  onClick={onNavigate}
                  className={navItemVariants({ active })}
                >
                  <>
                    {active && (
                      <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-sm bg-accent" />
                    )}
                    <IconComponent className="size-[18px] shrink-0" />
                    <span>{item.label}</span>
                  </>
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="relative mx-[18px] h-px shrink-0 bg-white/10" />

      <div className="relative flex shrink-0 items-center gap-3 px-[22px] py-3">
        <Avatar src={userAvatar} name={userName} size="sm" />
        <div className="flex flex-col overflow-hidden">
          <span className="truncate text-body-sm font-semibold text-white">
            {userName}
          </span>
          <span className="truncate text-caption text-navy-100">
            {userRole}
          </span>
        </div>
      </div>

      <div className="relative px-[22px] pb-3">
        <span className="text-caption text-navy-100/60">v{APP_VERSION}</span>
      </div>
    </aside>
  );
}

export { navItemVariants, type NavKey, type AdminSidebarProps };
