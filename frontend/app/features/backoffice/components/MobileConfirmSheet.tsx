import { Trash2 } from "lucide-react";
import { Button, Sheet } from "@/components/ui";
import { cn } from "@/lib/utils";

export interface MobileConfirmSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "default";
  onConfirm?: () => void;
  className?: string;
}

export function MobileConfirmSheet({
  open,
  onClose,
  title,
  description,
  confirmLabel = "Supprimer",
  cancelLabel = "Annuler",
  tone = "danger",
  onConfirm,
  className,
}: MobileConfirmSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} className={className}>
      <span
        className={cn(
          "flex size-14 items-center justify-center rounded-full",
          tone === "danger"
            ? "bg-red-50 text-error"
            : "bg-background-subtle text-primary",
        )}
      >
        <Trash2 className="size-6" />
      </span>

      <p className="text-center text-h4 text-foreground">{title}</p>
      <p className="text-center text-body-sm text-foreground-secondary">
        {description}
      </p>

      <div className="flex w-full items-center gap-3">
        <Button
          variant="secondary"
          size="lg"
          onClick={onClose}
          className="flex-1"
        >
          {cancelLabel}
        </Button>
        <Button
          variant={tone === "danger" ? "danger" : "primary"}
          size="lg"
          onClick={() => {
            onConfirm?.();
            onClose();
          }}
          className="flex-1"
        >
          {confirmLabel}
        </Button>
      </div>
    </Sheet>
  );
}
