import { useEffect, useRef, useState, type RefObject } from "react";

/** The closest ancestor that scrolls vertically, or the window. */
function scrollParentOf(element: HTMLElement | null): HTMLElement | Window {
  for (let node = element?.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === "auto" || overflowY === "scroll") return node;
  }
  return window;
}

/**
 * True while the page around `anchorRef` is being scrolled down past
 * `offset`; false again as soon as it scrolls back up. `tolerance` ignores
 * the small jitter of a finger resting on the screen.
 */
export function useHideOnScrollDown(
  anchorRef: RefObject<HTMLElement | null>,
  { offset = 120, tolerance = 8, disabled = false } = {},
) {
  const [hidden, setHidden] = useState(false);
  const lastY = useRef(0);

  useEffect(() => {
    if (disabled) return;
    const scroller = scrollParentOf(anchorRef.current);
    const readY = () => (scroller instanceof Window ? scroller.scrollY : scroller.scrollTop);
    lastY.current = readY();

    function handleScroll() {
      const y = readY();
      const delta = y - lastY.current;
      if (Math.abs(delta) < tolerance) return;
      setHidden(delta > 0 && y > offset);
      lastY.current = y;
    }

    scroller.addEventListener("scroll", handleScroll, { passive: true });
    return () => scroller.removeEventListener("scroll", handleScroll);
  }, [anchorRef, offset, tolerance, disabled]);

  return hidden && !disabled;
}
