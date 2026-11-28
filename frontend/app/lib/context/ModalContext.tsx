import { Modal } from "@/components/ui/modal";
import { ConfirmDialog } from "@/features/backoffice/components/ConfirmDialog";
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";

interface ModalOptions {
  size?: "sm" | "md" | "lg" | "xl" | "2xl" | "3xl";
  className?: string;
  bare?: boolean;
}

interface ConfirmModalOptions extends ModalOptions {
  icon: ReactNode;
  iconVariant?: "warning" | "danger";
  title: string;
  description: string;
  cancelLabel?: string;
  confirmLabel: string;
  confirmVariant?: "primary" | "danger";
  onConfirm: () => void | Promise<void>;
  onCancel?: () => void;
}

interface ModalContextValue {
  openModal: (content: ReactNode, options?: ModalOptions) => void;
  openConfirmModal: (options: ConfirmModalOptions) => void;
  closeModal: () => void;
}

const ModalContext = createContext<ModalContextValue | null>(null);

export function ModalProvider({ children }: { children: ReactNode }) {
  const [content, setContent] = useState<ReactNode>(null);
  const [options, setOptions] = useState<ModalOptions>({});
  const [open, setOpen] = useState(false);
  // There's only one modal slot (content/options/open above), shared by
  // every openModal/openConfirmModal call. Bumped on every open/close so
  // a confirm dialog's own auto-close (below) can tell whether something
  // else — most commonly its own onConfirm's catch block opening a
  // follow-up "here's why it failed" modal — already took over that slot
  // while it was awaiting onConfirm, instead of blindly clearing
  // whatever's showing now.
  const generationRef = useRef(0);

  const openModal = useCallback(
    (content: ReactNode, options: ModalOptions = {}) => {
      generationRef.current += 1;
      setContent(content);
      setOptions(options);
      setOpen(true);
    },
    [],
  );

  const closeModal = useCallback(() => {
    generationRef.current += 1;
    setOpen(false);
    setContent(null);
    setOptions({});
  }, []);

  const openConfirmModal = useCallback(
    ({
      icon,
      iconVariant = "warning",
      title,
      description,
      cancelLabel = "Annuler",
      confirmLabel,
      confirmVariant = "primary",
      onConfirm,
      onCancel,
      ...modalOptions
    }: ConfirmModalOptions) => {
      const handleCancel = () => {
        onCancel?.();
        closeModal();
      };

      generationRef.current += 1;
      const myGeneration = generationRef.current;

      const handleConfirm = async () => {
        await onConfirm();
        // Only auto-close if this dialog is still the one showing — if
        // onConfirm opened a different modal in the meantime (e.g. its
        // own catch block, on failure), closing unconditionally here
        // would wipe that follow-up modal out right after it opened,
        // since both share the same single modal slot.
        if (generationRef.current === myGeneration) {
          closeModal();
        }
      };

      setContent(
        <ConfirmDialog
          icon={icon}
          iconVariant={iconVariant}
          title={title}
          description={description}
          cancelLabel={cancelLabel}
          confirmLabel={confirmLabel}
          confirmVariant={confirmVariant}
          onCancel={handleCancel}
          onConfirm={handleConfirm}
        />,
      );

      setOptions({
        size: "sm",
        bare: true,
        ...modalOptions,
      });

      setOpen(true);
    },
    [closeModal],
  );

  return (
    <ModalContext.Provider value={{ openModal, openConfirmModal, closeModal }}>
      {children}

      <Modal
        open={open}
        onClose={closeModal}
        size={options.size}
        className={options.className}
        bare={options.bare}
      >
        {content}
      </Modal>
    </ModalContext.Provider>
  );
}

export function useModal() {
  const ctx = useContext(ModalContext);
  if (!ctx) {
    throw new Error("useModal must be used within ModalProvider");
  }
  return ctx;
}
