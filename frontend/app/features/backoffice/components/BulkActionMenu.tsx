import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BulkActionButton } from "./Bulk-action-button";

interface BulkActionMenuProps {
  label: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
  className?: string;
  panelClassName?: string;
}

export function BulkActionMenu({
  label,
  open,
  onToggle,
  children,
  className,
  panelClassName,
}: BulkActionMenuProps) {
  return (
    <div className={cn("relative", className)}>
      <BulkActionButton hasDropdown onClick={onToggle}>
        {label}
      </BulkActionButton>

      {open && (
        <div
          className={cn(
            "absolute left-0 top-full z-30 mt-4 rounded-2xl border border-border bg-white shadow-lg",
            panelClassName,
          )}
        >
          {children}
        </div>
      )}
    </div>
  );
}
