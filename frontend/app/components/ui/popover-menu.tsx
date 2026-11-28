import { CheckedIcon } from "@/assets/svg";
import { cn } from "@/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";

const menuItemVariants = cva(
  "flex items-center gap-2.5 px-3.5 py-[11px] text-body font-heading cursor-pointer transition-colors",
  {
    variants: {
      state: {
        default: "rounded-[20px] text-foreground",
        hover: "rounded-[20px] bg-background-subtle text-foreground",
        selected: "rounded-[14px] bg-background-subtle text-foreground",
      },
    },
    defaultVariants: {
      state: "default",
    },
  },
);

interface MenuItemProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof menuItemVariants> {
  selected?: boolean;
}

function MenuItem({
  className,
  state,
  selected,
  children,
  ...props
}: MenuItemProps) {
  const resolvedState = selected ? "selected" : state;

  return (
    <button
      role="menuitem"
      aria-checked={selected}
      className={cn(menuItemVariants({ state: resolvedState }), className)}
      {...props}
    >
      <span className="flex-1 text-left">{children}</span>
      {selected && (
        <CheckedIcon className="size-3.5 shrink-0 text-foreground" />
      )}
    </button>
  );
}

export { MenuItem, menuItemVariants };

const popoverMenuVariants = cva(
  "flex flex-col gap-1 rounded-xl border border-border bg-background p-2 shadow-[0_2px_6px_-1px_rgba(13,40,83,0.06),0_10px_24px_-6px_rgba(13,40,83,0.12)]",
  {
    variants: {
      size: {
        default: "w-60",
        sm: "w-48",
        lg: "w-72",
      },
    },
    defaultVariants: {
      size: "default",
    },
  },
);

interface PopoverMenuProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof popoverMenuVariants> {}

function PopoverMenu({
  className,
  size,
  children,
  ...props
}: PopoverMenuProps) {
  return (
    <div
      role="menu"
      className={cn(popoverMenuVariants({ size }), className)}
      {...props}
    >
      {children}
    </div>
  );
}

export { PopoverMenu, popoverMenuVariants };
