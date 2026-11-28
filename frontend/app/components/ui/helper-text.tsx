import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const helperTextVariants = cva("font-sans text-[12px] leading-tight", {
  variants: {
    tone: {
      neutral: "text-foreground-muted",
      error: "text-error",
      success: "text-success",
    },
  },
  defaultVariants: {
    tone: "neutral",
  },
});

export interface HelperTextProps
  extends
    React.HTMLAttributes<HTMLParagraphElement>,
    VariantProps<typeof helperTextVariants> {}

export function HelperText({ className, tone, ...props }: HelperTextProps) {
  return (
    <p
      className={cn(helperTextVariants({ tone }), className)}
      data-form-error={tone === "error" ? "" : undefined}
      {...props}
    />
  );
}
