import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { IconButton } from "./icon-button";
import { cn } from "@/lib/utils";
import { useBodyScrollLock } from "@/lib/hooks/useBodyScrollLock";

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
  side?: "left" | "right";
  /** Rendered last inside the panel, which is `relative` — so an
   * `absolute inset-0` node here covers the drawer whole, header and
   * footer included, instead of being trapped inside (and scrolling with)
   * the content area. Used for in-drawer confirmations. */
  overlay?: ReactNode;
  className?: string;
  /** Padding/layout for the scrolling content region. The header and
   * footer keep their own padding regardless, so a drawer whose content
   * needs to run edge to edge (the cart's full-bleed rows) can pass
   * `p-0` here without also stripping the title's breathing room. */
  contentClassName?: string;
}

// Kept in sync with the duration-200 classes below — the exit animation
// needs to actually finish playing before the panel unmounts.
const CLOSE_ANIMATION_MS = 200;

export function Drawer({
  open,
  onClose,
  title,
  children,
  footer,
  side = "right",
  overlay,
  className,
  contentClassName,
}: DrawerProps) {
  // Stays mounted for CLOSE_ANIMATION_MS after `open` goes false, so the
  // slide-out-to-* animation has time to play instead of the panel just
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

  const slideFrom = side === "right" ? "slide-in-from-right" : "slide-in-from-left";
  const slideTo = side === "right" ? "slide-out-to-right" : "slide-out-to-left";

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex",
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
          "absolute inset-0 bg-background-inverse/40 duration-200",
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
          "relative flex h-full w-105 max-w-full flex-col bg-white shadow-[0_28px_56px_-16px_rgba(13,40,83,0.22),0_8px_24px_-6px_rgba(13,40,83,0.12)] duration-200 ease-out",
          side === "right" ? "ml-auto" : "mr-auto",
          open
            ? cn("animate-in", slideFrom)
            : cn("animate-out fill-mode-forwards", slideTo),
          className,
        )}
      >
        {title && (
          // Own padding, so a caller that makes the content full-bleed
          // doesn't leave the title jammed into the corner.
          <div className="flex shrink-0 items-center justify-between gap-4 pt-6 pr-5 pb-4 pl-6">
            {/* Navy: every panel title in Figma is brand/primary, and
                a drawer heading is the most prominent one on screen
                while it's open. */}
            <p className="text-h4 text-primary">{title}</p>
            <IconButton
              variant="ghost"
              onClick={onClose}
              aria-label="Fermer"
              className="size-10 rounded-full bg-background-subtle"
            >
              <X className="size-4.5" />
            </IconButton>
          </div>
        )}

        {/* overscroll-y-contain: without it, a drag that reaches the end
            of this area's own scroll chains onto the page behind the
            drawer instead of just stopping — see Sheet's identical fix
            for the full explanation. */}
        <div
          className={cn(
            "min-h-0 flex-1 overflow-y-auto overscroll-y-contain",
            contentClassName ?? "px-6 pb-6",
          )}
        >
          {children}
        </div>

        {footer && <div className="shrink-0 px-6 pb-6">{footer}</div>}

        {overlay}
      </div>
    </div>
  );
}
