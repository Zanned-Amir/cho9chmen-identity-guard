import { cn } from "@/lib/utils";
import type { ComponentType, ReactNode, SVGProps } from "react";

/** A titled white card used to group a page's settings or details. */
export function SectionCard({
  title,
  description,
  icon: Icon,
  actions,
  children,
  className,
}: {
  title: string;
  description?: string;
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-5 rounded-2xl border border-border-subtle bg-white p-6", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          {Icon && (
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/5 text-primary">
              <Icon aria-hidden className="size-5" />
            </span>
          )}
          <div className="flex flex-col gap-1">
            <h3 className="text-h4 text-foreground">{title}</h3>
            {description && <p className="text-body-sm text-foreground-secondary">{description}</p>}
          </div>
        </div>
        {actions}
      </div>
      {children}
    </div>
  );
}
