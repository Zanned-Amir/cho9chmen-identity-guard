import { cva, type VariantProps } from "class-variance-authority";

const swatchVariants = cva("rounded-full cursor-pointer transition-all", {
  variants: {
    size: {
      sm: "size-5.5",
      md: "w-7 h-7",
    },
    selected: {
      true: "ring-[1.5px] ring-border-strong ring-offset-[5px]",
      false: "",
    },
  },
  defaultVariants: {
    size: "md",
    selected: false,
  },
});

interface ColorSwatchProps extends VariantProps<typeof swatchVariants> {
  color: string;
  onClick?: () => void;
  className?: string;
}

export function ColorSwatch({
  color,
  size,
  selected,
  onClick,
  className,
}: ColorSwatchProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={swatchVariants({ size, selected, className })}
      style={{ backgroundColor: color }}
      aria-label={`Select color ${color}`}
      aria-pressed={selected ?? false}
    />
  );
}
