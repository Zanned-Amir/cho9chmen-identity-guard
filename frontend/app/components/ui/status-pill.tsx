import type { ComponentType, SVGProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const statusPillVariants = cva(
  // shrink-0 and whitespace-nowrap: a status chip is one short label by
  // definition, and in a tight flex row it was being squeezed until the
  // label wrapped inside the pill ("Livraison à domicile" over three
  // lines, the pill taller than the heading beside it). The row wraps
  // instead of the chip.
  "inline-flex shrink-0 items-center gap-[7px] whitespace-nowrap rounded-full px-3 py-1.5 text-[12px] leading-tight font-sans",
  {
    variants: {
      tone: {
        success: "bg-green-50 text-success",
        warning: "bg-amber-50 text-warning",
        info: "bg-navy-50 text-navy-400",
        error: "bg-red-50 text-error",
        neutral: "bg-background-subtle text-foreground-muted",
      },
    },
    defaultVariants: {
      tone: "neutral",
    },
  },
);

const dotColorMap: Record<string, string> = {
  success: "bg-success",
  warning: "bg-warning",
  info: "bg-navy-400",
  error: "bg-error",
  neutral: "bg-foreground-muted",
};

export interface StatusPillProps
  extends
    React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof statusPillVariants> {
  /** Shown in place of the dot, so each status has its own shape. */
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
}

export function StatusPill({
  className,
  tone = "neutral",
  icon: Icon,
  children,
  ...props
}: StatusPillProps) {
  return (
    <span className={cn(statusPillVariants({ tone }), className)} {...props}>
      {Icon ? (
        <Icon aria-hidden className="size-3.5 shrink-0" />
      ) : (
        <span
          className={cn(
            "h-[7px] w-[7px] rounded-full shrink-0",
            dotColorMap[tone ?? "neutral"],
          )}
        />
      )}
      {children}
    </span>
  );
}
