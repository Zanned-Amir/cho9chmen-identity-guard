import { useEffect } from "react";

/** Anything a form marks as invalid: inputs (aria-invalid) and field
 * wrappers or messages that show an error (data-form-error). */
const ERROR_SELECTOR = '[data-form-error], [aria-invalid="true"]';
const FOCUSABLE = 'input:not([type="hidden"]), textarea, select, [role="combobox"], button';

// Validation can be async (zod resolvers, server errors), so errors are
// looked for twice: soon after the attempt, then once more a bit later.
const CHECK_DELAYS_MS = [120, 450];

function visibleErrors(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(ERROR_SELECTOR)].filter(
    (el) => el.getClientRects().length > 0,
  );
}

function revealFirst(errors: HTMLElement[]) {
  const first = errors[0];
  if (!first) return;
  first.scrollIntoView({ behavior: "smooth", block: "center" });
  const target = first.matches(FOCUSABLE) ? first : first.querySelector<HTMLElement>(FOCUSABLE);
  target?.focus({ preventScroll: true });
}

/**
 * Scrolls to (and focuses) the first invalid field after a failed save, so
 * an error below the fold is never missed. A form submit always reveals the
 * first error; a plain button click only does when it made new errors
 * appear, so clicking a tab never jumps to an error left from before.
 */
export function useScrollToFormErrors() {
  useEffect(() => {
    const timers: number[] = [];

    function schedule(onlyIfNew: boolean) {
      const before = new Set(visibleErrors());
      timers.forEach(window.clearTimeout);
      timers.length = 0;
      let done = false;
      for (const delay of CHECK_DELAYS_MS) {
        timers.push(
          window.setTimeout(() => {
            if (done) return;
            const errors = visibleErrors();
            if (errors.length === 0) return;
            if (onlyIfNew && errors.every((el) => before.has(el))) return;
            done = true;
            revealFirst(errors);
          }, delay),
        );
      }
    }

    function onSubmit() {
      schedule(false);
    }

    function onClick(event: MouseEvent) {
      const button = (event.target as Element | null)?.closest("button");
      // Submit buttons inside a <form> are already covered by the submit event.
      if (!button || (button.type === "submit" && button.form)) return;
      schedule(true);
    }

    document.addEventListener("submit", onSubmit, true);
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("submit", onSubmit, true);
      document.removeEventListener("click", onClick, true);
      timers.forEach(window.clearTimeout);
    };
  }, []);
}
