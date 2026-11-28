import { cva, type VariantProps } from "class-variance-authority";
import { StarIcon as StarSvgIcon } from "@/assets/svg";
import { cn } from "@/lib/utils";

const starIconVariants = cva("inline-flex items-center justify-center", {
  variants: {
    size: {
      sm: "w-3 h-3",
      md: "w-4 h-4",
      lg: "w-5 h-5",
    },
    fill: {
      full: "text-accent",
      empty: "text-border-strong",
    },
  },
  defaultVariants: {
    size: "md",
    fill: "full",
  },
});

interface StarIconProps extends VariantProps<typeof starIconVariants> {
  className?: string;
}

export function StarIcon({ size, fill, className }: StarIconProps) {
  return (
    <span className={cn(starIconVariants({ size, fill, className }))}>
      <StarSvgIcon className="size-full" />
    </span>
  );
}
