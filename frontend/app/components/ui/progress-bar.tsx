// components/ui/ProgressBar.tsx
import { cva, type VariantProps } from "class-variance-authority";

const trackVariants = cva(
  "w-full h-2 rounded-full bg-background-subtle overflow-hidden",
);

const fillVariants = cva("h-full rounded-full transition-all", {
  variants: {
    tone: {
      accent: "bg-accent",
      success: "bg-success",
    },
  },
  defaultVariants: {
    tone: "accent",
  },
});

interface ProgressBarProps extends VariantProps<typeof fillVariants> {
  value: number; // 0–100
  className?: string;
}

export function ProgressBar({ value, tone, className }: ProgressBarProps) {
  const clamped = Math.min(Math.max(value, 0), 100);

  return (
    <div className={trackVariants({ className })}>
      <div
        className={fillVariants({ tone })}
        style={{ width: `${clamped}%` }}
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
      />
    </div>
  );
}
