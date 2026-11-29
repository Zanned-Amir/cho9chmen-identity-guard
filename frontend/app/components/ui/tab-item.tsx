import { cva, type VariantProps } from "class-variance-authority";

const tabItemVariants = cva(
  "inline-flex items-center justify-center font-heading text-sm cursor-pointer transition-colors",
  {
    variants: {
      variant: {
        underline: "px-1 py-1.5",
        pill: "px-4.5 py-2.5 rounded-full",
        segment: "h-8 whitespace-nowrap rounded-lg px-3.5 text-[13px] font-semibold",
      },
      state: {
        active: "",
        inactive: "",
      },
    },
    compoundVariants: [
      { variant: "underline", state: "active", className: "text-foreground" },
      {
        variant: "underline",
        state: "inactive",
        className: "text-foreground-secondary",
      },
      {
        variant: "pill",
        state: "active",
        className: "bg-primary text-white",
      },
      {
        variant: "pill",
        state: "inactive",
        className: "text-foreground-secondary",
      },
      {
        variant: "segment",
        state: "active",
        className:
          "bg-primary text-white",
      },
      {
        variant: "segment",
        state: "inactive",
        className: "text-foreground-secondary",
      },
    ],
    defaultVariants: {
      variant: "underline",
      state: "active",
    },
  },
);

interface TabItemProps extends VariantProps<typeof tabItemVariants> {
  label: string;
  onClick?: () => void;
  className?: string;
}

export function TabItem({
  label,
  variant,
  state,
  onClick,
  className,
}: TabItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={tabItemVariants({ variant, state, className })}
    >
      <span>{label}</span>
      {variant === "underline" && state === "active" && (
        <span className="absolute bottom-0 left-1 right-1 h-0.5 rounded-full bg-primary" />
      )}
    </button>
  );
}

// Wrapper with underline indicator
interface TabsProps {
  items: string[];
  activeIndex?: number;
  variant?: "underline" | "pill" | "segment";
  onChange?: (index: number) => void;
  className?: string;
}

export function Tabs({
  items,
  activeIndex = 0,
  variant = "underline",
  onChange,
  className,
}: TabsProps) {
  const containerClass =
    variant === "segment"
      ? "inline-grid w-fit max-w-full auto-cols-fr grid-flow-col gap-1 rounded-xl border border-border bg-background p-1"
      : "inline-flex items-center gap-4";

  return (
    <div className={`${containerClass} ${className ?? ""}`}>
      {items.map((item, i) => (
        <div
          key={item}
          className={variant === "underline" ? "relative pb-2" : variant === "segment" ? "grid" : ""}
        >
          <TabItem
            label={item}
            variant={variant}
            state={i === activeIndex ? "active" : "inactive"}
            onClick={() => onChange?.(i)}
          />
          {variant === "underline" && i === activeIndex && (
            <span className="absolute bottom-0 inset-x-1 h-0.5 rounded-full bg-primary" />
          )}
        </div>
      ))}
    </div>
  );
}
