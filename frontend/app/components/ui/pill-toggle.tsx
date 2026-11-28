import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PillToggleOption<T extends string> {
  value: T;
  /** Rendered as-is when `icon` is omitted. Still required as the
   * accessible name when `icon` is given and `label` isn't shown
   * visually — see `ariaLabel`. */
  label?: string;
  /** Icon-only segment (CategoriesPage's tree/table switch was this
   * shape before this component gained the option) — renders at a fixed
   * size instead of text, so mixing icon and text segments in one
   * toggle isn't supported. Pairs with `ariaLabel` for the name a
   * screen reader announces, since there's no visible label to fall
   * back on. */
  icon?: ReactNode;
  ariaLabel?: string;
}

interface PillToggleProps<T extends string> {
  options: PillToggleOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  disabled?: boolean;
}

/** Compact pill toggle — built to replace `SegmentedControl`
 * (./segmented-control.tsx), which renders with no visible pill/padding
 * in this app (confirmed twice: CategoriesPage's tree/table switch, and
 * MediaPickerModal's Médiathèque/Téléverser tabs both showed the option
 * labels running together with no background at all). `bg-background-
 * subtle` track, active segment gets `bg-white` + `shadow-sm`, text or
 * icon segments (per option, but not mixed in one toggle) — reuse
 * anywhere a 2–3-option in-page toggle is needed, storefront or
 * backoffice. */
export function PillToggle<T extends string>({
  options,
  value,
  onChange,
  className,
  disabled = false,
}: PillToggleProps<T>) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-0.5 rounded-lg border border-border bg-background-subtle p-1",
        className,
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          disabled={disabled}
          onClick={() => onChange(option.value)}
          aria-pressed={value === option.value}
          aria-label={option.icon ? (option.ariaLabel ?? option.label) : undefined}
          title={option.icon ? (option.ariaLabel ?? option.label) : undefined}
          className={cn(
            "rounded-md transition-colors",
            option.icon
              ? "flex size-7 items-center justify-center"
              : "px-3 py-1.5 text-body-sm font-medium",
            value === option.value
              ? "bg-white text-primary shadow-sm"
              : "text-foreground-muted hover:text-foreground-secondary",
            disabled && "cursor-not-allowed opacity-60",
          )}
        >
          {option.icon ?? option.label}
        </button>
      ))}
    </div>
  );
}
