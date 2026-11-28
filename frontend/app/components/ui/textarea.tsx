import { forwardRef } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const textareaVariants = cva(
  // See input.tsx for why this is -secondary, not -muted.
  "w-full font-sans text-[16px] leading-tight text-foreground placeholder:text-foreground-secondary outline-none resize-y transition-colors rounded-[14px] p-4",
  {
    variants: {
      state: {
        default: "bg-background-subtle border-transparent border-[1.5px]",
        focus: "bg-background-subtle border-accent border-2",
        error: "bg-background-subtle border-error border-[1.5px]",
      },
    },
    defaultVariants: {
      state: "default",
    },
  },
);

export interface TextareaProps
  extends
    React.TextareaHTMLAttributes<HTMLTextAreaElement>,
    VariantProps<typeof textareaVariants> {
  error?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, state, error, ...props }, ref) => {
    const resolvedState = error ? "error" : (state ?? "default");

    return (
      <textarea
        ref={ref}
        aria-invalid={resolvedState === "error" || undefined}
        className={cn(
          textareaVariants({ state: resolvedState }),
          "focus:border-accent focus:border-2",
          resolvedState === "error" && "focus:border-error",
          className,
        )}
        {...props}
      />
    );
  },
);
Textarea.displayName = "Textarea";
