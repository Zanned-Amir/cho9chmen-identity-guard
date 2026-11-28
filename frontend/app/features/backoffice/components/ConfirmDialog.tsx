import { IconChip } from "@/components/ui";
import { useState, type ReactNode } from "react";

interface ConfirmDialogProps {
  icon: ReactNode;
  iconVariant?: "warning" | "danger";
  title: string;
  description: string;
  cancelLabel?: string;
  confirmLabel: string;
  confirmVariant?: "primary" | "danger";
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDialog({
  icon,
  iconVariant = "warning",
  title,
  description,
  cancelLabel = "Annuler",
  confirmLabel,
  confirmVariant = "primary",
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  // ModalContext's own handleConfirm awaits onConfirm before closing the
  // modal — but that only decides when the modal disappears, not whether
  // this button is clickable in the meantime. Every openConfirmModal call
  // site (delete-address, cancel-order, etc.) shares this one component,
  // so the guard belongs here once rather than re-added at each caller.
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleConfirmClick = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onConfirm();
    } finally {
      // No need to reset on success: onConfirm resolving is what lets
      // ModalContext close this dialog, and the component unmounts with
      // it. Resetting still matters for the failure path, where the
      // modal stays open (see ModalContext's generation comment).
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full rounded-2xl bg-white p-5 md:p-8 shadow-[0_12px_32px_rgba(0,0,0,0.18)] animate-in fade-in zoom-in-95 duration-200">
      <IconChip
        className={
          iconVariant === "danger"
            ? "bg-red-50 text-red-500"
            : "bg-amber-50 text-amber-500"
        }
      >
        {icon}
      </IconChip>

      <h3 className="mt-4 text-lg font-semibold text-foreground">{title}</h3>

      <p className="mt-2 text-sm leading-7 text-foreground-muted">
        {description}
      </p>

      <div className="mt-6 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          className="
            h-12 min-w-[132px] rounded-full border border-border bg-white px-5
            text-sm font-semibold text-foreground
            transition-all duration-200 ease-out
            hover:border-foreground/15 hover:bg-neutral-50 hover:shadow-sm
            active:scale-[0.98] active:bg-neutral-100
            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20
            disabled:pointer-events-none disabled:opacity-50
          "
        >
          {cancelLabel}
        </button>

        <button
          type="button"
          onClick={handleConfirmClick}
          disabled={isSubmitting}
          className={`h-12 min-w-[132px] rounded-full px-5 text-sm font-semibold text-white
            transition-all duration-200 ease-out
            focus-visible:outline-none focus-visible:ring-2
            active:scale-[0.98]
            disabled:pointer-events-none disabled:opacity-50
            ${
              confirmVariant === "danger"
                ? `
                  bg-error
                  hover:bg-error/90 hover:shadow-md
                  active:bg-error/80
                  focus-visible:ring-error/20
                `
                : `
                  bg-primary
                  hover:bg-primary/90 hover:shadow-md
                  active:bg-primary/80
                  focus-visible:ring-primary/20
                `
            }`}
        >
          {isSubmitting ? "Patientez…" : confirmLabel}
        </button>
      </div>
    </div>
  );
}
