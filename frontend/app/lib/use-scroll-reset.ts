import { useEffect, type RefObject } from "react";
import { useLocation, useNavigationType } from "react-router";

/**
 * Puts a scroll container back to the top when the route changes.
 *
 * `<ScrollRestoration />` in root.tsx only ever moves `window`, and this
 * app's window does not scroll: app.css sets `overflow: hidden` on html,
 * body and #root, and each layout scrolls inside its own element instead.
 * So a navigation left the container exactly where it was — click a
 * product halfway down a listing and the detail page opened halfway down
 * too, showing whatever happened to be at that offset.
 *
 * Three cases are deliberately left alone:
 *
 * - **Back and forward.** A POP navigation should return you to where you
 *   were; jumping to the top there is the same bug in the other direction.
 * - **Hash links.** `#avis` means "go to that element", so a reset would
 *   fight the anchor it was asked to honour.
 * - **Query-only changes.** Paginating a list or applying a filter keeps
 *   the same pathname, and the controls are usually above the results —
 *   scrolling away from them is not what the click asked for.
 */
export function useScrollReset(ref: RefObject<HTMLElement | null>): void {
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType === "POP") return;
    if (hash) return;

    // `auto`, not `smooth`: this is a new page, not a movement within the
    // current one — animating it reads as the old page sliding away.
    ref.current?.scrollTo({ top: 0, behavior: "auto" });
    // `hash` and `navigationType` are read, not depended on: re-running
    // when only they change would scroll on an anchor click.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, ref]);
}
