import { cva, type VariantProps } from "class-variance-authority";
import { type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const iconVariants = cva("inline-flex items-center justify-center shrink-0", {
  variants: {
    size: {
      sm: "w-4 h-4",
      md: "w-5 h-5",
      lg: "w-6 h-6",
    },
  },
  defaultVariants: {
    size: "md",
  },
});

interface IconProps
  extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof iconVariants> {
  children: ReactNode;
}

export function Icon({ size, className, children, ...props }: IconProps) {
  return (
    <span className={cn(iconVariants({ size }), className)} {...props}>
      {children}
    </span>
  );
}
