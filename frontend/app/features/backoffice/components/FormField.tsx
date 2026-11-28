import { type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";

export interface FormFieldProps {
  label: string;
  required?: boolean;
  helperText?: string;
  error?: string;
  className?: string;
  children: ReactNode;
  /** Optional control shown right-aligned next to the label (e.g. a "Tout
   * désélectionner" reset link for a picker field) — off by default so
   * every existing usage is unaffected. */
  action?: ReactNode;
}

export function FormField({
  label,
  required,
  helperText,
  error,
  className,
  children,
  action,
}: FormFieldProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)} data-form-error={error ? "" : undefined}>
      <div className="flex items-center justify-between gap-3">
        <Label required={required}>{label}</Label>
        {action}
      </div>
      {children}
      {(error || helperText) && (
        <p
          className={cn(
            "text-caption",
            error ? "text-error" : "text-foreground-muted",
          )}
        >
          {error ?? helperText}
        </p>
      )}
    </div>
  );
}
