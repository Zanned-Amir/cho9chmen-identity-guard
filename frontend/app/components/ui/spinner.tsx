import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const spinnerVariants = cva(
  "animate-spin rounded-full border-2 border-current border-t-transparent",
  {
    variants: {
      tone: {
        brand: "text-primary",
        inverse: "text-white",
        muted: "text-foreground-muted",
      },
      size: {
        sm: "w-[18px] h-[18px]",
        md: "w-6 h-6",
        lg: "w-8 h-8",
      },
    },
    defaultVariants: {
      tone: "brand",
      size: "md",
    },
  },
);

interface SpinnerProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof spinnerVariants> {}

export function Spinner({ tone, size, className, ...props }: SpinnerProps) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={cn(spinnerVariants({ tone, size }), className)}
      {...props}
    />
  );
}
