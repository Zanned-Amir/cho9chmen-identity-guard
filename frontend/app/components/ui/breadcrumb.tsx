import { NavLink } from "react-router";
import { ArrowRightIcon } from "@/assets/svg";
import { cn } from "@/lib/utils";

export interface BreadcrumbItem {
  label: string;
  to?: string;
  onClick?: () => void;
  className?: string;
}

export interface BreadcrumbProps {
  items: BreadcrumbItem[];
  /** "inverse" is the trail as it sits inside a CategoryBanner — white on
   * the dark photo scrim, where the default navy/grey pair would be
   * invisible. Same markup and same arrow separators either way. */
  tone?: "default" | "inverse";
  className?: string;
}

export function Breadcrumb({ items, tone = "default", className }: BreadcrumbProps) {
  const isInverse = tone === "inverse";
  return (
    <nav aria-label="Breadcrumb" className={cn("flex min-w-0 items-center", className)}>
      <ol className="flex min-w-0 items-center gap-2 text-body-sm">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;

          return (
            // Ancestors keep their full name on one line; the current page,
            // which can be a long product name, is cut with an ellipsis.
            <li
              key={`${item.label}-${index}`}
              className={cn("flex items-center gap-2", isLast ? "min-w-0" : "shrink-0 whitespace-nowrap")}
            >
              {item.to && !isLast ? (
                <NavLink
                  to={item.to}
                  onClick={item.onClick}
                  className={cn(
                    "transition-colors",
                    isInverse
                      ? "text-white/85 hover:text-white"
                      : "text-primary hover:text-foreground-secondary",
                    item.className,
                  )}
                >
                  {item.label}
                </NavLink>
              ) : (
                <span
                  aria-current={isLast ? "page" : undefined}
                  title={isLast ? item.label : undefined}
                  className={cn(
                    isLast && "truncate",
                    isInverse
                      ? isLast
                        ? "text-white"
                        : "text-white/85"
                      : isLast
                        ? "text-foreground-secondary"
                        : "text-primary",
                    item.className,
                  )}
                >
                  {item.label}
                </span>
              )}

              {!isLast && (
                <ArrowRightIcon
                  className={cn(
                    "h-3.5 w-3.5",
                    isInverse ? "text-white/60" : "text-foreground-muted",
                  )}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
