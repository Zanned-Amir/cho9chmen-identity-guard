import { cn } from "@/lib/utils";

export interface SegmentedControlProps {
  label?: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

/** Equal-width segments (the widest label sets the width), white track with a border so it
 * stays visible on the grey backoffice background, navy fill for the active segment. */
export function SegmentedControl({
  label,
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps) {
  return (
    <div className={cn("flex w-fit max-w-full shrink-0 flex-col gap-1.5", className)}>
      {label && <span className="text-label text-primary">{label}</span>}
      <div
        role="group"
        aria-label={label}
        className="inline-grid max-w-full auto-cols-fr grid-flow-col gap-1 overflow-x-auto rounded-xl border border-border bg-background p-1"
      >
        {options.map((option) => {
          const isActive = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onChange(option.value)}
              aria-pressed={isActive}
              className={cn(
                "flex h-[38px] min-w-20 items-center justify-center whitespace-nowrap rounded-lg px-3.5 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                isActive
                  ? "bg-primary text-white"
                  : "text-foreground-secondary hover:bg-background-subtle hover:text-foreground",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
