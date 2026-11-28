import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const countBadgeVariants = cva(
  "inline-flex items-center justify-center rounded-full min-w-[18px] h-[18px] px-1 text-[11px] font-semibold leading-none text-white",
  {
    variants: {
      tone: {
        accent: "bg-accent",
        error: "bg-error",
        neutral: "bg-neutral-400",
      },
    },
    defaultVariants: {
      tone: "accent",
    },
  },
);

interface CountBadgeProps
  extends
    React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof countBadgeVariants> {
  count: number;
}

export function CountBadge({
  tone,
  count,
  className,
  ...props
}: CountBadgeProps) {
  if (count <= 0) {
    return null;
  }
  return (
    <span className={cn(countBadgeVariants({ tone }), className)} {...props}>
      {count}
    </span>
  );
}
