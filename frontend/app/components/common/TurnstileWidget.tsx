// components/common/TurnstileWidget.tsx
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { cn } from "@/lib/utils";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
          size?: "normal" | "flexible" | "compact";
        },
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

// render=explicit: this component always calls window.turnstile.render()
// itself — without this flag, the script also runs its own implicit
// auto-scan of the DOM for cf-turnstile-class elements on load, which is
// pure redundant work here (Cloudflare's own docs recommend it whenever
// explicit rendering is used).
const SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
// Module-level, not component state: several widgets can mount across a
// session (login, then later a guest checkout) and the script should only
// ever be fetched once, shared by whichever one asks first.
let scriptLoadPromise: Promise<void> | null = null;

function loadTurnstileScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  if (scriptLoadPromise) return scriptLoadPromise;

  scriptLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptLoadPromise = null;
      reject(new Error("Impossible de charger Cloudflare Turnstile."));
    };
    document.head.appendChild(script);
  });

  return scriptLoadPromise;
}

interface TurnstileWidgetProps {
  siteKey: string;
  onVerify: (token: string) => void;
  /** Turnstile tokens are short-lived — clears whatever token onVerify
   * last handed the form, so a stale one can't sit in state and be
   * submitted after it's no longer valid. */
  onExpire?: () => void;
  className?: string;
}

export interface TurnstileWidgetHandle {
  /** Gets the widget ready to produce a new token — needed anywhere a
   * form can be submitted more than once in a page visit (order
   * tracking's lookup, retried for a typo'd code): a Turnstile token is
   * single-use, so re-submitting the one already handed to onVerify just
   * gets a second rejection from the server, not a retry of the check
   * itself. A no-op before the widget has actually rendered. */
  reset: () => void;
}

/**
 * Cloudflare's anti-bot check on the password login form, a guest's
 * checkout submission, and the order-tracking lookup — see the backend's
 * TurnstileGuard, which is what actually verifies the token this
 * produces.
 *
 * Imperative `window.turnstile.render`, not the script's own declarative
 * `data-sitekey` auto-scan: the auto-scan only runs once, on script load,
 * which misses a widget that mounts later (a route navigated to after the
 * script already loaded elsewhere in the session).
 */
export const TurnstileWidget = forwardRef<TurnstileWidgetHandle, TurnstileWidgetProps>(
  function TurnstileWidget({ siteKey, onVerify, onExpire, className }, ref) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [failedToLoad, setFailedToLoad] = useState(false);

  useImperativeHandle(ref, () => ({
    reset: () => {
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.reset(widgetIdRef.current);
      }
    },
  }));

  useEffect(() => {
    let cancelled = false;

    loadTurnstileScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile) return;
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          callback: onVerify,
          "expired-callback": onExpire,
          "error-callback": () => setFailedToLoad(true),
          // "compact" (150×140, a squarish box) looked visually out of
          // place next to this form's wide, horizontal, pill-shaped
          // fields, on any screen — not just mobile. "flexible" renders
          // the normal wide bar instead, filling the container down to a
          // 300px floor. That floor no longer exceeds this form's actual
          // content width the way it did before StorefrontAuthLayout's
          // own padding was fixed — the auth card now leaves ~295-310px
          // on a real phone, not ~247px.
          size: "flexible",
        });
      })
      .catch(() => setFailedToLoad(true));

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
      }
    };
    // Deliberately just `siteKey`: onVerify/onExpire are read once at
    // render time by Turnstile's own script, not on every prop change —
    // re-running this for a new callback identity would tear down and
    // remount the widget on every parent re-render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteKey]);

  return (
    <div className={cn("w-full", className)}>
      <div ref={containerRef} />
      {failedToLoad && (
        <p className="text-caption text-error">
          La vérification anti-robot n'a pas pu se charger. Rechargez la page.
        </p>
      )}
    </div>
  );
  },
);
