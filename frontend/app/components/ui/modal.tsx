import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { IconButton } from "./icon-button";
import { cn } from "@/lib/utils";
import { useBodyScrollLock } from "@/lib/hooks/useBodyScrollLock";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  /** Width preset for the dialog frame. Defaults to "md" (the original w-130).
   * xl/2xl/3xl added for the Personnalisation section editors (Figma node
   * 1687:68893) — those aren't one fixed size, each editor's real width
   * varies by how much content it holds (640–760px), wider than sm/md/lg
   * covered. */
  size?: "sm" | "md" | "lg" | "xl" | "2xl" | "3xl";
  /**
   * When true, the Modal renders no chrome of its own (no white card, no
   * padding, no shadow, no title bar) — only the overlay + centering wrapper.
   * Use this when `children` is already a fully-styled card (e.g.
   * ConfirmDialog), otherwise you get a card nested inside a card.
   */
  bare?: boolean;
}

const SIZE_CLASSNAMES = {
  sm: "w-100",
  md: "w-130",
  lg: "w-160",
  xl: "w-170",
  "2xl": "w-180",
  "3xl": "w-190",
} as const;

// Kept in sync with the duration-150 classes below — the exit animation
// needs to actually finish playing before the dialog unmounts.
const CLOSE_ANIMATION_MS = 150;

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  className,
  size = "md",
  bare = false,
}: ModalProps) {
  // Stays mounted for CLOSE_ANIMATION_MS after `open` goes false, so the
  // fade/zoom-out animation has time to play instead of the dialog just
  // vanishing (the previous `if (!open) return null` had no exit state).
  // useLayoutEffect (not useEffect) so the mount-on-open branch commits
  // before the browser paints — no one-frame flash of nothing.
  const [isMounted, setIsMounted] = useState(open);

  useLayoutEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing local "still mounted for the animation" state to the `open` prop is this effect's entire purpose.
      setIsMounted(true);
      return;
    }
    const timeout = setTimeout(() => setIsMounted(false), CLOSE_ANIMATION_MS);
    return () => clearTimeout(timeout);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  useBodyScrollLock(open);

  if (!isMounted) return null;

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex justify-center",
        // A sheet on a phone, a dialog from md up: a panel that rises
        // from the edge the thumb is already at is the pattern the
        // mobile designs use throughout.
        //
        // Both kinds rise from the bottom; they differ only in how they
        // meet the edge. A bare child is a finished card with its own
        // corners on all four sides, so it sits just clear of the edge
        // and reads as floating. Modal's own chrome rounds only its top,
        // so it meets the edge flush.
        bare
          ? "items-end p-2 md:items-center md:p-4"
          : "items-end p-0 md:items-center md:p-4",
        // Belt-and-suspenders: while this is only ever supposed to be in
        // the DOM for CLOSE_ANIMATION_MS after closing, a full-viewport
        // `fixed inset-0` layer left with pointer events on — for any
        // reason, including a future bug in the isMounted timing above —
        // would silently swallow every click on the entire app underneath
        // it. Never let the closed state be clickable.
        !open && "pointer-events-none",
      )}
    >
      <div
        className={cn(
          "absolute inset-0 bg-background-inverse/40 duration-150",
          open
            ? "animate-in fade-in-0"
            : "animate-out fade-out-0 fill-mode-forwards",
        )}
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          // max-h leaves room for the outer wrapper's p-4 on both edges —
          // without it, a dialog taller than the viewport just overflowed
          // top/bottom with no way to reach the rest short of zooming the
          // whole page out. flex/flex-col + min-h-0 on the scrollable
          // children area (below) is what actually makes that clamp work.
          "relative flex w-full max-w-full flex-col overflow-hidden duration-150",
          // 90vh on a phone so the page it rose from stays visible behind
          // it, which is what tells you the sheet is a layer and not a
          // new screen.
          "max-h-[90vh] md:max-h-[calc(100vh-2rem)]",
          SIZE_CLASSNAMES[size],
          open
            ? "animate-in fade-in-0 slide-in-from-bottom md:slide-in-from-bottom-0 md:zoom-in-95"
            : "animate-out fade-out-0 slide-out-to-bottom fill-mode-forwards md:slide-out-to-bottom-0 md:zoom-out-95",
          !bare &&
            "gap-4 rounded-t-[22px] bg-white px-5 pb-6 pt-3 md:gap-5 md:rounded-[18px] md:p-7 shadow-[0_28px_56px_-16px_rgba(13,40,83,0.22),0_8px_24px_-6px_rgba(13,40,83,0.12)]",
          className,
        )}
      >
        {/* The same handle Sheet draws, so a panel that rises from the
            bottom looks the same whichever component put it there. It is
            a marker, not a control — the backdrop and Escape close this. */}
        {!bare && (
          <span
            aria-hidden
            className="mx-auto h-1.25 w-10 shrink-0 rounded-full bg-border-strong md:hidden"
          />
        )}

        {!bare && title && (
          <div className="flex shrink-0 items-center justify-between gap-4">
            {/* Navy, matching Drawer and every panel title in Figma. */}
            <p className="text-h4 text-primary">{title}</p>
            <IconButton variant="ghost" onClick={onClose} aria-label="Fermer">
              <X className="size-5" />
            </IconButton>
          </div>
        )}

        {/* Scrolls in bare mode too, which it did not used to.
            The frame above clamps its height and hides its overflow, so a
            bare modal whose card grew past the viewport — a long form,
            a list — was simply cut off with no way to reach the rest of
            it, including its own confirm button. Chrome or no chrome, a
            dialog taller than the screen has to scroll.

            overscroll-y-contain: without it, a drag that reaches the end
            of this area's own scroll chains onto the page behind the
            modal instead of just stopping — see Sheet's identical fix
            for the full explanation. */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain">
          {children}
        </div>

        {/* Stacked and full width on a phone, in the designs' own order:
            the action first, the way out under it. A 90px button adrift
            in a 358px row is a target somebody misses. */}
        {!bare && footer && (
          <div className="flex shrink-0 flex-col-reverse gap-2.5 md:flex-row md:items-center md:justify-end md:gap-3 [&>*]:w-full md:[&>*]:w-auto">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

interface ModalHeaderProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  onClose?: () => void;
}

/** Standalone header for `bare` modals (e.g. ExportModal, ActionModal) that
 * build their own layout inside `Modal`'s children instead of using its
 * `title`/`footer` props. */
export function ModalHeader({ title, description, icon, onClose }: ModalHeaderProps) {
  return (
    <>
      {icon && <div className="mb-0">{icon}</div>}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-h4 text-foreground">{title}</h3>
          {description && (
            <p className="mt-1 text-body-sm text-foreground-secondary">
              {description}
            </p>
          )}
        </div>

        {onClose && (
          <IconButton variant="ghost" onClick={onClose} aria-label="Fermer">
            <X className="size-5" />
          </IconButton>
        )}
      </div>
    </>
  );
}

/** Pairs with `ModalHeader` for `bare` modals — see above. */
export function ModalFooter({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center justify-end gap-3 pt-2">{children}</div>
  );
}
