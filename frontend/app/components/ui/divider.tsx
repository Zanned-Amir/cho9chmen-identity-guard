import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";

const dividerVariants = cva("shrink-0 bg-border", {
  variants: {
    orientation: {
      horizontal: "h-px w-full",
      vertical: "w-px h-full",
    },
  },
  defaultVariants: {
    orientation: "horizontal",
  },
});

type DividerOrientation = "horizontal" | "vertical";

type DividerProps = Omit<React.ComponentProps<"div">, "children"> & {
  orientation?: DividerOrientation;
  label?: string;
};

function Divider({
  orientation = "horizontal",
  label,
  className,
  ...props
}: DividerProps) {
  if (label && orientation === "horizontal") {
    return (
      <div
        className={cn("flex w-full items-center gap-3", className)}
        role="separator"
        aria-orientation="horizontal"
        {...props}
      >
        <span className="h-px flex-1 bg-border" />
        <span className="text-caption text-foreground-muted">{label}</span>
        <span className="h-px flex-1 bg-border" />
      </div>
    );
  }

  return (
    <div
      className={cn(dividerVariants({ orientation }), className)}
      role="separator"
      aria-orientation={orientation}
      {...props}
    />
  );
}

export { Divider, dividerVariants };
