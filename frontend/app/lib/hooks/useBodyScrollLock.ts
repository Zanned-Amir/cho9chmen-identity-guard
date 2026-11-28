import { useEffect } from "react";

let lockCount = 0;
let savedScrollY = 0;

/**
 * Locks page scroll while `active` is true — for any fixed-overlay
 * component (Modal, Sheet, Drawer) that needs the page behind it to stay
 * still.
 *
 * Plain `body { overflow: hidden }` (what this used to be, and what
 * Header.tsx's mobile menu still uses) looks right on desktop and on
 * Android, but iOS Safari doesn't actually honor it for touch scrolling —
 * a finger-drag anywhere on the screen still scrolls the document straight
 * through a `position: fixed` overlay, which is what made a mobile sheet
 * look like it "kept scrolling forever" past its own content into blank
 * space. The fix iOS actually respects is pinning the body itself: give it
 * `position: fixed` at a negative offset equal to the current scroll
 * position, which removes it from the normal scrolling flow entirely
 * (rather than asking it nicely not to scroll), then undo that and jump
 * back to the same scrollY on unlock so the page doesn't appear to jump.
 *
 * Reference-counted (`lockCount`) so two overlays open at once (a confirm
 * dialog stacked on a sheet) don't have the first one's close prematurely
 * unlock scroll out from under the second.
 */
export function useBodyScrollLock(active: boolean): void {
  useEffect(() => {
    if (!active) return;

    if (lockCount === 0) {
      savedScrollY = window.scrollY;
      const { body } = document;
      body.style.position = "fixed";
      body.style.top = `-${savedScrollY}px`;
      body.style.left = "0";
      body.style.right = "0";
      body.style.width = "100%";
    }
    lockCount += 1;

    return () => {
      lockCount -= 1;
      if (lockCount > 0) return;

      const { body } = document;
      body.style.position = "";
      body.style.top = "";
      body.style.left = "";
      body.style.right = "";
      body.style.width = "";
      window.scrollTo(0, savedScrollY);
    };
  }, [active]);
}
