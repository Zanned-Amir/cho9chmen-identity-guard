import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { ChevronDown } from "lucide-react";

const bulkActionButtonVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-body-sm font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border border-white/30 text-white hover:bg-white/10",
        destructive: "bg-error text-white hover:bg-red-700",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BulkActionButtonProps
  extends
    ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof bulkActionButtonVariants> {
  hasDropdown?: boolean;
}

export const BulkActionButton = forwardRef<
  HTMLButtonElement,
  BulkActionButtonProps
>(({ className, variant, hasDropdown, children, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    className={cn(bulkActionButtonVariants({ variant }), className)}
    {...props}
  >
    {children}
    {hasDropdown && <ChevronDown className="h-4 w-4" />}
  </button>
));

BulkActionButton.displayName = "BulkActionButton";
