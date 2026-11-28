import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SettingRowProps {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}

/** A label+description on the left, a single control (toggle/select) on
 * the right, bottom border — the "Admin/SettingRow" pattern repeated
 * across Taxes/Notifications/Security/Profile settings (Figma node
 * 566:12452 and children). */
export function SettingRow({
  title,
  description,
  children,
  className,
}: SettingRowProps) {
  return (
    <div
      className={cn(
        "flex w-full items-center gap-6 border-b border-border py-4.5 last:border-b-0",
        className,
      )}
    >
      <div className="flex flex-1 flex-col gap-1">
        <p className="text-body text-foreground">{title}</p>
        {description && (
          <p className="text-caption text-foreground-muted">{description}</p>
        )}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
