import { type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface BulkActionBarProps {
  count: number;
  onDeselectAll?: () => void;
  children: ReactNode;
  className?: string;
}

export function BulkActionBar({
  count,
  onDeselectAll,
  children,
  className,
}: BulkActionBarProps) {
  const hasSelection = count > 0;
  const selectionLabel =
    count === 0
      ? "Aucun produit sélectionné"
      : count === 1
        ? "1 produit sélectionné"
        : `${count} produits sélectionnés`;

  return (
    <div
      className={cn(
        "flex min-h-[52px] items-center gap-3 rounded-full px-4 py-2 transition-colors",
        hasSelection ? "bg-primary" : "bg-primary/70",
        className,
      )}
    >
      <div className="flex items-center gap-2">
        <span
          className={cn(
            "inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-caption text-white",
            hasSelection ? "bg-accent" : "bg-white/20",
          )}
        >
          {count}
        </span>

        <span className="text-body-sm text-white">{selectionLabel}</span>

        {hasSelection && onDeselectAll && (
          <button
            type="button"
            onClick={onDeselectAll}
            className="text-body-sm text-white/70 transition-colors hover:text-white"
          >
            Tout désélectionner
          </button>
        )}
      </div>

      {hasSelection && (
        <div className="ml-auto flex items-center gap-2">{children}</div>
      )}
    </div>
  );
}
