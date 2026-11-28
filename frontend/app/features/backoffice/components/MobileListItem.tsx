import { MoreVertical } from "lucide-react";
import { type ReactNode } from "react";
import { StatusPill, type StatusPillProps } from "@/components/ui";
import { cn } from "@/lib/utils";

export interface MobileListItemProps {
  icon: ReactNode;
  title: string;
  subtitle: string;
  amount?: string;
  status?: string;
  statusTone?: NonNullable<StatusPillProps["tone"]>;
  onClick?: () => void;
  onMoreClick?: () => void;
  className?: string;
}

export function MobileListItem({
  icon,
  title,
  subtitle,
  amount,
  status,
  statusTone = "success",
  onClick,
  onMoreClick,
  className,
}: MobileListItemProps) {
  return (
    <div
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      className={cn(
        "flex w-full items-center gap-3 rounded-2xl border border-neutral-100 bg-white py-3 pl-3 pr-3.5",
        onClick && "cursor-pointer",
        className,
      )}
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-navy-50 text-primary">
        {icon}
      </span>

      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="truncate text-body-sm font-semibold text-primary">
          {title}
        </p>
        <p className="truncate text-caption text-foreground-muted">
          {subtitle}
        </p>
      </div>

      {(amount || status) && (
        <div className="flex shrink-0 flex-col items-end gap-1">
          {amount && (
            <p className="text-body-sm font-semibold text-primary">{amount}</p>
          )}
          {status && (
            <StatusPill tone={statusTone} className="px-2 py-0.75 text-[11px]">
              {status}
            </StatusPill>
          )}
        </div>
      )}

      {onMoreClick && (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onMoreClick();
          }}
          aria-label="Plus d'options"
          className="shrink-0 text-foreground-muted"
        >
          <MoreVertical className="size-4" />
        </button>
      )}
    </div>
  );
}
