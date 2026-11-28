import { type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Breadcrumb, type BreadcrumbItem } from "@/components/ui/breadcrumb";
import { useSetAdminPageChrome } from "./AdminPageChrome";

interface AdminPageHeaderProps {
  title: string;
  subtitle?: string;
  breadcrumbs?: BreadcrumbItem[];
  badge?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function AdminPageHeader({
  title,
  subtitle,
  breadcrumbs,
  badge,
  actions,
  className,
}: AdminPageHeaderProps) {
  // The top bar shows this on a phone, where there is room for the title
  // or the search box but not both. The last crumb is this page, so the
  // one before it is where "back" goes — a page with no trail is a
  // section of its own and gets the menu button instead.
  const parent = breadcrumbs?.at(-2);
  useSetAdminPageChrome({
    title,
    hasParent: (breadcrumbs?.length ?? 0) > 1,
    parentPath: parent?.to ?? null,
  });

  return (
    <div
      className={cn(
        "flex flex-col gap-3 border-b border-border bg-white px-4 py-2.5 md:px-6 md:py-4",
        className,
      )}
    >
      {/* A trail of four ancestors is most of a phone's width and none of
          its use: the drawer and the back gesture are how somebody gets
          out of a page there. Kept from `md` up, where it costs nothing. */}
      {breadcrumbs && breadcrumbs.length > 0 && (
        <div className="hidden md:block">
          <Breadcrumb items={breadcrumbs} />
        </div>
      )}

      {/* Title takes the free width and the actions never shrink, so a
          long product name wraps (at most two lines) instead of pushing
          the buttons out of view. */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 flex-1 flex-col gap-1 empty:hidden">
          <div className="flex flex-wrap items-center gap-2">
            {/* Hidden on a phone: the top bar is already showing it. */}
            <h1
              title={title}
              className="hidden min-w-0 text-h4 text-primary [overflow-wrap:anywhere] md:line-clamp-2 md:text-h3"
            >
              {title}
            </h1>
            {badge}
          </div>

          {/* A sentence explaining the page, under a title the top bar is
              already showing, above the controls somebody came here to
              use. It earns its line at a desk and costs one on a phone. */}
          {subtitle && (
            <p className="hidden text-body-sm text-foreground-secondary md:block">
              {subtitle}
            </p>
          )}
        </div>

        {/* One row that swipes, not a stack. Three full-width buttons is
            a hundred and fifty pixels of a phone's screen before the page
            itself begins — and these are a page's occasional actions
            (Corbeille, Exporter), not the thing somebody opened it for. */}
        {actions && (
          <div className="scroll-row -mx-4 flex gap-2 px-4 md:mx-0 md:flex-wrap md:items-center md:gap-3 md:px-0 lg:shrink-0 lg:justify-end [&>*]:shrink-0">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}
