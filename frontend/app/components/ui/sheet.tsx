import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useBodyScrollLock } from "@/lib/hooks/useBodyScrollLock";

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  className?: string;
}

// Kept in sync with the duration-200 classes below — same reasoning as
// Drawer's own CLOSE_ANIMATION_MS: the exit animation needs to actually
// finish playing before the sheet unmounts.
const CLOSE_ANIMATION_MS = 200;

export function Sheet({ open, onClose, title, children, className }: SheetProps) {
  // Stays mounted for CLOSE_ANIMATION_MS after `open` goes false so the
  // slide-out-to-bottom animation has somewhere to play instead of the
  // sheet just vanishing — the previous `if (!open) return null` had no
  // exit state at all, on either side (backdrop or panel), so opening and
  // closing both snapped instantly. Mirrors Drawer's own mount timing.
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
        "fixed inset-0 z-50 flex items-end justify-center",
        // Same belt-and-suspenders as Drawer — never leave a full-viewport
        // layer clickable once it's supposed to be closed.
        !open && "pointer-events-none",
      )}
    >
      <div
        className={cn(
          "absolute inset-0 bg-background-inverse/40 duration-200",
          open ? "animate-in fade-in-0" : "animate-out fade-out-0 fill-mode-forwards",
        )}
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          // overscroll-y-contain: a caller whose content is all one
          // scrollable unit adds its own overflow-y-auto via `className`
          // once content can outgrow the panel (e.g. QuickViewModal:
          // "max-h-[88vh] ... overflow-y-auto"). A caller with a sticky
          // footer below the scroll area instead puts overflow-y-auto on
          // its own inner wrapper and leaves this panel unscrollable (the
          // storefront filter sheets: StorePage etc.) — either way,
          // without overscroll-y-contain somewhere on whichever element
          // actually scrolls, dragging past that scroll area's own end
          // chains the touch gesture onto the page *behind* the sheet
          // instead of just stopping, which is what read as "I can keep
          // scrolling forever past the button into empty space": the
          // sheet had already run out of content, the drag just kept
          // going into whatever was behind it.
          "relative flex w-full flex-col items-center gap-4 overscroll-y-contain rounded-t-[22px] bg-white px-5 pb-6 pt-2.5 shadow-[0_4px_10px_-2px_rgba(13,40,83,0.06),0_1px_2px_rgba(13,40,83,0.04)] duration-200 ease-out",
          open
            ? "animate-in slide-in-from-bottom"
            : "animate-out slide-out-to-bottom fill-mode-forwards",
          className,
        )}
      >
        <span className="h-1.25 w-10 shrink-0 rounded-full bg-border-strong" />
        {title && <p className="text-title text-primary">{title}</p>}
        {children}
      </div>
    </div>
  );
}
