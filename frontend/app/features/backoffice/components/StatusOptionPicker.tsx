import type { ComponentType, SVGProps } from "react";
import type { StatusPillProps } from "@/components/ui/status-pill";
import { cn } from "@/lib/utils";

type Tone = NonNullable<StatusPillProps["tone"]>;

export interface StatusOption<T extends string> {
  value: T;
  label: string;
  tone: Tone;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  disabled?: boolean;
}

// Same tints as StatusPill, so a choice looks like the pill it produces.
const SELECTED_TONE: Record<Tone, string> = {
  success: "border-success bg-green-50 text-success",
  warning: "border-warning bg-amber-50 text-warning",
  info: "border-navy-400 bg-navy-50 text-navy-700",
  error: "border-error bg-red-50 text-error",
  neutral: "border-foreground-muted bg-background-subtle text-foreground",
};

/** A status chosen from buttons carrying each status's icon and colour. */
export function StatusOptionPicker<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: StatusOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const selected = option.value === value;
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={option.disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-body-sm transition-colors",
              selected
                ? cn("font-semibold", SELECTED_TONE[option.tone])
                : "border-border text-foreground-secondary hover:bg-background-subtle",
              option.disabled && "cursor-not-allowed opacity-40 hover:bg-transparent",
            )}
          >
            <Icon aria-hidden className="size-4 shrink-0" />
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
