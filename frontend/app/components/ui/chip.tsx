import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const chipVariants = cva(
  "inline-flex items-center justify-center rounded-full px-4 py-2 font-heading text-sm transition-colors cursor-pointer select-none",
  {
    variants: {
      state: {
        default:
          "bg-white text-foreground-secondary border border-border-strong hover:bg-background-subtle",
        selected: "bg-primary text-white border border-transparent",
      },
    },
    defaultVariants: {
      state: "default",
    },
  },
);

export interface ChipProps
  extends
    ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof chipVariants> {
  selected?: boolean;
  /** Shown as a pill after the label; omitted while unknown. */
  count?: number;
}

const Chip = forwardRef<HTMLButtonElement, ChipProps>(
  ({ className, state, selected, count, children, ...props }, ref) => {
    const resolvedState = selected ? "selected" : (state ?? "default");
    return (
      <button
        className={cn(chipVariants({ state: resolvedState, className }))}
        role="option"
        aria-selected={resolvedState === "selected"}
        ref={ref}
        {...props}
      >
        {children}
        {count !== undefined && (
          <span
            className={cn(
              "ml-2 rounded-full px-2 py-0.5 text-caption tabular-nums",
              resolvedState === "selected"
                ? "bg-white/20 text-white"
                : "bg-background-subtle text-foreground-secondary",
            )}
          >
            {count.toLocaleString("fr-FR")}
          </span>
        )}
      </button>
    );
  },
);
Chip.displayName = "Chip";

export { Chip, chipVariants };
