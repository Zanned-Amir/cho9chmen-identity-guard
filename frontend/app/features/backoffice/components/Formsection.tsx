import { forwardRef, type HTMLAttributes, type ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const formSectionVariants = cva("flex flex-col", {
  variants: {
    spacing: {
      default: "gap-6",
      compact: "gap-4",
    },
  },
  defaultVariants: {
    spacing: "default",
  },
});

export interface FormSectionProps
  extends
    HTMLAttributes<HTMLElement>,
    VariantProps<typeof formSectionVariants> {
  title: string;
  description?: string;
  /** Optional control shown right-aligned next to the title (e.g. a "Tout
   * retirer" reset action) — off by default so every existing usage is
   * unaffected. Same pattern as FormField's `action` prop. */
  action?: ReactNode;
}

const FormSection = forwardRef<HTMLElement, FormSectionProps>(
  ({ className, spacing, title, description, action, children, ...props }, ref) => {
    return (
      <section
        ref={ref}
        className={cn(formSectionVariants({ spacing }), className)}
        {...props}
      >
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-h4 text-foreground">{title}</h3>
            {action}
          </div>
          {description && (
            <p className="text-body-sm text-foreground-secondary">
              {description}
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-border bg-background p-6 flex flex-col gap-5">
          {children}
        </div>
      </section>
    );
  },
);
FormSection.displayName = "FormSection";

export { FormSection, formSectionVariants };
