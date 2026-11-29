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
        "inline-grid w-fit max-w-full auto-cols-fr grid-flow-col gap-1 rounded-xl border border-border bg-background p-1",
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
            "flex items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
            option.icon
              ? "size-7"
              : "h-8 whitespace-nowrap px-3.5 text-[13px] font-semibold",
            value === option.value
              ? "bg-primary text-white"
              : "text-foreground-secondary hover:bg-background-subtle hover:text-foreground",
            disabled && "cursor-not-allowed opacity-60",
          )}
        >
          {option.icon ?? option.label}
        </button>
      ))}
    </div>
  );
}
