import type { ReactNode } from "react";
import { Button } from "@/components/ui";
import { ModalFooter, ModalHeader } from "@/components/ui/modal";

interface ActionModalProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  onClose: () => void;
  onConfirm?: () => void;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: "primary" | "danger";
  children?: ReactNode;
  hideFooter?: boolean;
}

export function ActionModal({
  title,
  description,
  icon,
  onClose,
  onConfirm,
  confirmLabel = "Confirmer",
  cancelLabel = "Annuler",
  confirmVariant = "primary",
  children,
  hideFooter = false,
}: ActionModalProps) {
  return (
    <>
      <ModalHeader
        title={title}
        description={description}
        icon={icon}
        onClose={icon ? undefined : onClose}
      />

      {children ? <div>{children}</div> : null}

      {!hideFooter && (
        <ModalFooter>
          <Button variant="secondary" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button variant={confirmVariant} onClick={onConfirm ?? onClose}>
            {confirmLabel}
          </Button>
        </ModalFooter>
      )}
    </>
  );
}
