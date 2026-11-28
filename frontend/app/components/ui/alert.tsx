import { cva, type VariantProps } from "class-variance-authority";
import { Info, CircleCheck, AlertTriangle, CircleX, X } from "lucide-react";
import { cn } from "@/lib/utils";

const alertVariants = cva(
  "flex items-center gap-3 rounded-[10px] px-3.5 py-3 text-body-sm text-foreground",
  {
    variants: {
      tone: {
        info: "bg-navy-50",
        success: "bg-green-50",
        warning: "bg-amber-50",
        error: "bg-red-50",
      },
    },
    defaultVariants: {
      tone: "info",
    },
  },
);

const iconVariants = cva("size-5 shrink-0", {
  variants: {
    tone: {
      info: "text-navy-700",
      success: "text-green-700",
      warning: "text-amber-700",
      error: "text-red-700",
    },
  },
  defaultVariants: {
    tone: "info",
  },
});

const toneIcons = {
  info: Info,
  success: CircleCheck,
  warning: AlertTriangle,
  error: CircleX,
} as const;

interface AlertProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof alertVariants> {
  onClose?: () => void;
}

function Alert({
  className,
  tone = "info",
  children,
  onClose,
  ...props
}: AlertProps) {
  const Icon = toneIcons[tone ?? "info"];

  return (
    <div
      className={cn(alertVariants({ tone }), className)}
      role="alert"
      {...props}
    >
      <Icon className={cn(iconVariants({ tone }))} />
      <p className="flex-1">{children}</p>
      {onClose && (
        <button
          onClick={onClose}
          className="shrink-0 text-foreground-muted hover:text-foreground-secondary transition-colors"
          aria-label="Fermer"
        >
          <X className="size-5" />
        </button>
      )}
    </div>
  );
}

export { Alert, alertVariants };
