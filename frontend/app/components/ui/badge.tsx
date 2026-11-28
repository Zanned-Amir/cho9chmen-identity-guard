import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-full font-sans",
  {
    variants: {
      tone: {
        promo: "bg-accent text-white",
        nouveau: "bg-navy-400 text-white",
        bestseller: "bg-primary text-white",
        neutral: "bg-background-subtle text-foreground",
        // The soft navy chip Figma puts on cart and product cards:
        // navy text on the lightest navy tint, so a category reads as
        // brand furniture rather than as another grey label.
        brand: "bg-navy-50 font-medium text-primary",
      },
      size: {
        md: "px-2.5 py-[5px] text-[12px] leading-tight",
        sm: "px-2 py-[3px] text-[10px] leading-tight",
        // Figma's category chip: 11px on 9px/3px padding.
        chip: "px-[9px] py-[3px] text-[11px] leading-tight",
      },
    },
    defaultVariants: {
      tone: "neutral",
      size: "md",
    },
  },
);

export interface BadgeProps
  extends
    React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, size, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ tone, size }), className)} {...props} />
  );
}
