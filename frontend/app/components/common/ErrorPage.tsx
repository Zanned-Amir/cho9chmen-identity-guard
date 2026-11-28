import { cva, type VariantProps } from "class-variance-authority";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const errorPageVariants = cva(
  "flex min-h-screen flex-col items-center justify-center px-4 py-20 text-center",
  {
    variants: {
      variant: {
        "403": "",
        "404": "",
        "500": "",
      },
    },
    defaultVariants: {
      variant: "404",
    },
  },
);

interface ErrorPageProps extends VariantProps<typeof errorPageVariants> {
  className?: string;
  icon?: LucideIcon;
  code?: string;
  title: string;
  description: string;
  primaryLabel: string;
  secondaryLabel?: string;
  onPrimaryAction?: () => void;
  onSecondaryAction?: () => void;
  iconClassName?: string;
}

export function ErrorPage({
  variant = "404",
  className,
  icon: Icon,
  code,
  title,
  description,
  primaryLabel,
  secondaryLabel,
  onPrimaryAction,
  onSecondaryAction,
  iconClassName,
}: ErrorPageProps) {
  return (
    <div className={cn(errorPageVariants({ variant }), className)}>
      <div className="flex flex-col items-center gap-3">
        {Icon ? (
          <Icon
            className={cn("h-16 w-16 text-muted-foreground", iconClassName)}
          />
        ) : null}

        {code ? <h1 className="text-display text-primary">{code}</h1> : null}

        <h2 className="mt-1 text-h3 text-primary">{title}</h2>

        <p className="mt-2 max-w-sm text-body text-foreground-secondary">
          {description}
        </p>
      </div>

      <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row">
        <button
          type="button"
          onClick={onPrimaryAction}
          className="rounded-full bg-primary px-6 py-3 text-button text-white transition-colors hover:bg-primary-hover"
        >
          {primaryLabel}
        </button>

        {secondaryLabel ? (
          <button
            type="button"
            onClick={onSecondaryAction}
            className="rounded-full border border-border-strong px-6 py-3 text-button text-primary transition-colors hover:bg-neutral-50"
          >
            {secondaryLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}
