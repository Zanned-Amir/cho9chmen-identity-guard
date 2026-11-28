import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const cardVariants = cva("rounded-3xl border border-border bg-white", {
  variants: {
    elevation: {
      flat: "",
      raised:
        "shadow-[0_1px_2px_rgba(13,40,83,0.04),0_4px_10px_-2px_rgba(13,40,83,0.06)]",
    },
    padding: {
      sm: "p-4",
      md: "p-6",
      lg: "p-8",
    },
  },
  defaultVariants: {
    elevation: "flat",
    padding: "md",
  },
});

interface CardProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof cardVariants> {}

export function Card({
  elevation,
  padding,
  className,
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(cardVariants({ elevation, padding }), className)}
      {...props}
    >
      {children}
    </div>
  );
}
