import { NavLink, useLocation } from "react-router";
import { cva } from "class-variance-authority";
import { useAppAbility } from "@/features/auth/AbilityContext";
import { cn } from "@/lib/utils";

interface SubNavItem {
  label: string;
  value: string;
  to: string;
  count?: number;
  exact?: boolean;
  /** CASL permissions the user must all hold to see this tab. */
  permissions?: { action: string; resource: string }[];
}

interface SubNavProps {
  items: SubNavItem[];
  className?: string;
}

const tabVariants = cva(
  [
    "relative flex flex-col items-center gap-2 px-1 pt-1.5 pb-0",
    "text-body-sm font-heading bg-transparent border-none transition-colors",
  ],
  {
    variants: {
      state: {
        active: "text-foreground",
        inactive: "text-foreground-muted hover:text-foreground-secondary",
      },
    },
    defaultVariants: {
      state: "inactive",
    },
  },
);

export function SubNav({ items, className }: SubNavProps) {
  const { pathname } = useLocation();
  const ability = useAppAbility();
  const visibleItems = items.filter((item) =>
    (item.permissions ?? []).every((permission) =>
      ability.can(permission.action, permission.resource),
    ),
  );

  return (
    <nav
      className={cn(
        // scroll-row: with four or more tabs this strip is wider than a
        // phone. Flex would otherwise squash every label or push the page
        // sideways; now the strip itself swipes, with no scrollbar drawn
        // across the bottom border.
        "scroll-row flex items-center gap-1.5 border-b border-border bg-background px-4 pt-3 pb-0 sm:px-10",
        className,
      )}
    >
      {visibleItems.map((item) => {
        const isActive = item.exact
          ? pathname === item.to
          : pathname === item.to || pathname.startsWith(`${item.to}/`);

        return (
          <NavLink
            key={item.value}
            to={item.to}
            end={item.exact}
            className={cn(
              // shrink-0 so a tab keeps its label on one line and the row
              // scrolls, rather than every tab compressing to fit.
              "shrink-0",
              tabVariants({ state: isActive ? "active" : "inactive" }),
            )}
          >
            <span className="flex items-center gap-1.5">
              {item.label}
              {item.count !== undefined && (
                <span
                  className={cn(
                    "text-caption tabular-nums",
                    isActive
                      ? "text-foreground-secondary"
                      : "text-foreground-muted",
                  )}
                >
                  {item.count}
                </span>
              )}
            </span>

            <span
              className={cn(
                "h-0.5 w-12 rounded-none bg-primary transition-opacity",
                isActive ? "opacity-100" : "opacity-0",
              )}
            />
          </NavLink>
        );
      })}
    </nav>
  );
}
