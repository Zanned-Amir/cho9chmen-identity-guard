import { NavLink } from "react-router";
import { BadgeCheck, LayoutGrid, MoreHorizontal, SlidersHorizontal, UserCog } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAppAbility } from "@/features/auth/AbilityContext";
import { NAV_ITEM_PERMISSION, type NavKey } from "./AdminSideBar";

interface BottomNavItem {
  /** Keyed to the sidebar's own nav, so the permission that decides
   * whether this tab appears is the one that decides its section. */
  key: NavKey;
  label: string;
  to: string;
  icon: typeof LayoutGrid;
  /** Matches the tab against the current path — the destination is one
   * route, but a tab stays lit across the whole section it belongs to. */
  match: string;
}

const ITEMS: BottomNavItem[] = [
  { key: "dashboard", label: "Tableau", to: "/backoffice/overview/dashboard", icon: LayoutGrid, match: "/backoffice/overview" },
  { key: "brands", label: "Marques", to: "/backoffice/shield/brands", icon: BadgeCheck, match: "/backoffice/shield/brands" },
  { key: "policy", label: "Politique", to: "/backoffice/shield/policy", icon: SlidersHorizontal, match: "/backoffice/shield/policy" },
  { key: "team", label: "Équipe", to: "/backoffice/team/members", icon: UserCog, match: "/backoffice/team" },
];

interface AdminBottomNavProps {
  /** Opens the full menu — everything that does not fit four tabs, which
   * is most of the backoffice. */
  onMoreClick: () => void;
  currentPath: string;
}

/**
 * The four sections a phone is actually used for, plus a way to the rest.
 *
 * A backoffice has about twenty sections and a phone has room for five.
 * These four are what someone reaches for away from a desk — is the order
 * paid, is the product in stock, who is this customer — and "Plus" opens
 * the same sidebar the desktop has, so nothing becomes unreachable.
 *
 * Hidden from `lg` up, where the sidebar is always on screen.
 */
export function AdminBottomNav({ onMoreClick, currentPath }: AdminBottomNavProps) {
  const ability = useAppAbility();

  // The sidebar's map, not a second one. A tab that bounces straight to a
  // "pas autorisé" is worse than no tab, and a tab hidden from a role
  // that does hold the permission is worse than both.
  const items = ITEMS.filter((item) => {
    const permission = NAV_ITEM_PERMISSION[item.key];
    if (!permission) return true;
    const resources = Array.isArray(permission.resource)
      ? permission.resource
      : [permission.resource];
    return resources.some((resource) => ability.can(permission.action, resource));
  });

  return (
    <nav
      aria-label="Navigation principale"
      // pb-safe: a phone's home indicator sits over the last few pixels,
      // and a tab under it cannot be tapped.
      className="flex shrink-0 items-stretch border-t border-border-subtle bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active = currentPath.startsWith(item.match);

        return (
          <NavLink
            key={item.key}
            to={item.to}
            className={cn(
              "flex flex-1 flex-col items-center justify-center gap-1 py-2 text-caption transition-colors",
              active ? "text-primary" : "text-foreground-muted",
            )}
          >
            <Icon className={cn("size-5", active && "text-primary")} />
            <span className={cn("truncate", active && "font-semibold")}>
              {item.label}
            </span>
          </NavLink>
        );
      })}

      <button
        type="button"
        onClick={onMoreClick}
        className="flex flex-1 flex-col items-center justify-center gap-1 py-2 text-caption text-foreground-muted transition-colors hover:text-foreground"
      >
        <MoreHorizontal className="size-5" />
        <span>Plus</span>
      </button>
    </nav>
  );
}
