import { forwardRef } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const inputVariants = cva(
  // placeholder:text-foreground-secondary, not -muted — foreground-muted
  // (#a8a49b) on bg-background-subtle (#f7f6f4) is ~1.5:1 contrast, close
  // to invisible in practice ("the title input is transparent" reports —
  // it was always an empty field showing its placeholder, not a real bug
  // in the typed-text color, but the placeholder itself was too faint to
  // read as a hint). Same fix applied to Textarea below.
  "w-full font-sans text-[16px] leading-tight text-foreground placeholder:text-foreground-secondary outline-none transition-colors",
  {
    variants: {
      state: {
        default: "bg-background-subtle border-transparent",
        focus: "bg-background-subtle border-accent ring-0",
        error: "bg-background-subtle border-error",
        disabled:
          "bg-neutral-100 border-transparent text-foreground-muted cursor-not-allowed",
      },
      size: {
        md: "h-[52px] px-4 rounded-[35px] border-[1.5px]",
      },
    },
    compoundVariants: [{ state: "focus", size: "md", className: "border-2" }],
    defaultVariants: {
      state: "default",
      size: "md",
    },
  },
);

export interface InputProps
  extends
    Omit<React.InputHTMLAttributes<HTMLInputElement>, "size">,
    VariantProps<typeof inputVariants> {
  error?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, state, size, error, disabled, ...props }, ref) => {
    const resolvedState = disabled
      ? "disabled"
      : error
        ? "error"
        : (state ?? "default");

    return (
      <input
        ref={ref}
        disabled={disabled}
        aria-invalid={resolvedState === "error" || undefined}
        className={cn(
          inputVariants({ state: resolvedState, size }),
          "focus:border-accent focus:border-2",
          resolvedState === "error" && "focus:border-error",
          className,
        )}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";
