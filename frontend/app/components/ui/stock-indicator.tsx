import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const stockVariants = cva(
  "inline-flex items-center gap-2 text-[14px] leading-tight font-sans",
  {
    variants: {
      status: {
        inStock: "text-success",
        low: "text-warning",
        out: "text-error",
      },
    },
    defaultVariants: {
      status: "inStock",
    },
  },
);

const dotColorMap: Record<string, string> = {
  inStock: "bg-success",
  low: "bg-warning",
  out: "bg-error",
};

export interface StockIndicatorProps
  extends
    React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof stockVariants> {}

export function StockIndicator({
  className,
  status = "inStock",
  children,
  ...props
}: StockIndicatorProps) {
  return (
    <span className={cn(stockVariants({ status }), className)} {...props}>
      <span
        className={cn(
          "h-2 w-2 rounded-full shrink-0",
          dotColorMap[status ?? "inStock"],
        )}
      />
      {children}
    </span>
  );
}
