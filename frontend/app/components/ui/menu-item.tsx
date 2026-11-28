import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const menuItemVariants = cva(
  "w-full px-3.5 py-[11px] font-sans text-[16px] leading-tight text-foreground cursor-pointer transition-colors",
  {
    variants: {
      state: {
        default: "bg-transparent rounded-[20px]",
        hover: "bg-background-subtle rounded-[20px]",
        selected: "bg-background-subtle rounded-[14px]",
      },
    },
    defaultVariants: {
      state: "default",
    },
  },
);

export interface MenuItemProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof menuItemVariants> {
  selected?: boolean;
}

export function MenuItem({
  className,
  state,
  selected,
  ...props
}: MenuItemProps) {
  const resolvedState = selected ? "selected" : (state ?? "default");

  return (
    <button
      className={cn(
        menuItemVariants({ state: resolvedState }),
        "hover:bg-background-subtle",
        className,
      )}
      {...props}
    />
  );
}
