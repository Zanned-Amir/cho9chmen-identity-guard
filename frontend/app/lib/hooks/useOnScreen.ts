import { useEffect, useRef, useState } from "react";

/** The storefront tab bar is fixed over the bottom 64px, so anything
 * behind it is on the page but not visible to the customer. */
const TAB_BAR_HEIGHT = 64;

/**
 * Whether an element is actually in view.
 *
 * Written for the pattern both the express form and the cart use: a
 * sticky action bar on phones that exists only while the real button is
 * off screen, so the two are never both visible and the customer is never
 * offered the same action twice.
 *
 * Starts as `true` rather than `false`. The observer has not run on the
 * first paint, and assuming "off screen" would flash the sticky bar for a
 * frame on every page load — including pages where the button was in view
 * the whole time.
 *
 * Without IntersectionObserver the answer stays `true`, which hides the
 * duplicate bar rather than pinning one permanently over the page.
 */
export function useOnScreen<T extends HTMLElement>(): {
  ref: React.RefObject<T | null>;
  isOnScreen: boolean;
} {
  const ref = useRef<T>(null);
  const [isOnScreen, setIsOnScreen] = useState(true);

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => setIsOnScreen(entry.isIntersecting),
      { rootMargin: `0px 0px -${TAB_BAR_HEIGHT}px 0px` },
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return { ref, isOnScreen };
}
