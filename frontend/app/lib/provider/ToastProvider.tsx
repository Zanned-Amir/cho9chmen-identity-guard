import * as React from "react";
import { createPortal } from "react-dom";
import { Toast, type ToastProps } from "../../components/ui/toast";

type ToastVariant = NonNullable<ToastProps["variant"]>;
type ToastPosition = "top-left" | "top-right" | "bottom-left" | "bottom-right";
type ToastAnimation = "slide" | "fade" | "zoom";
type SwipeDirection = "left" | "right" | "both";

type ToastItem = {
  id: string;
  title?: string;
  description: string;
  variant: ToastVariant;
  icon?: React.ReactNode;
  duration?: number;
  position?: ToastPosition;
  animation?: ToastAnimation;
  closing?: boolean;
  removeDelay?: number;
  swipeToClose?: boolean;
  swipeDirection?: SwipeDirection;
};

type ShowToastInput = {
  title?: string;
  description: string;
  variant?: ToastVariant;
  icon?: React.ReactNode;
  duration?: number;
  position?: ToastPosition;
  animation?: ToastAnimation;
  removeDelay?: number;
  swipeToClose?: boolean;
  swipeDirection?: SwipeDirection;
};

type ToastContextValue = {
  showToast: (input: ShowToastInput) => string;
  success: (
    description: string,
    options?: Omit<ShowToastInput, "description" | "variant">,
  ) => string;
  error: (
    description: string,
    options?: Omit<ShowToastInput, "description" | "variant">,
  ) => string;
  warning: (
    description: string,
    options?: Omit<ShowToastInput, "description" | "variant">,
  ) => string;
  info: (
    description: string,
    options?: Omit<ShowToastInput, "description" | "variant">,
  ) => string;
  removeToast: (id: string) => void;
  clearToasts: () => void;
};

const DEFAULT_DURATION = 4000;
const DEFAULT_POSITION: ToastPosition = "top-right";
const DEFAULT_ANIMATION: ToastAnimation = "slide";
const DEFAULT_REMOVE_DELAY = 220;
const DEFAULT_SWIPE_TO_CLOSE = true;

const ToastContext = React.createContext<ToastContextValue | null>(null);

function createToastId() {
  return crypto.randomUUID();
}

function getContainerClasses(position: ToastPosition) {
  const base =
    "pointer-events-none fixed z-[9999] flex w-[calc(100vw-2rem)] max-w-[420px] flex-col gap-3";

  switch (position) {
    case "top-left":
      return `${base} left-4 top-4`;
    case "top-right":
      return `${base} right-4 top-4`;
    case "bottom-left":
      return `${base} left-4 bottom-4`;
    case "bottom-right":
      return `${base} right-4 bottom-4`;
    default:
      return `${base} right-4 top-4`;
  }
}

function getSwipeDirection(position: ToastPosition): SwipeDirection {
  return position === "top-right" || position === "bottom-right"
    ? "right"
    : "left";
}

function getToastAnimationClasses(
  _position: ToastPosition,
  animation: ToastAnimation,
  closing?: boolean,
) {
  if (animation === "fade") {
    return closing
      ? "opacity-0 duration-200 ease-out"
      : "opacity-100 duration-300 ease-out";
  }

  if (animation === "zoom") {
    return closing
      ? "scale-[0.98] opacity-0 duration-200 ease-out"
      : "scale-100 opacity-100 duration-300 ease-out";
  }

  return closing
    ? "opacity-0 duration-200 ease-out"
    : "opacity-100 duration-300 ease-out";
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);
  const [mounted, setMounted] = React.useState(false);

  const autoCloseTimers = React.useRef<Map<string, number>>(new Map());
  const removeTimers = React.useRef<Map<string, number>>(new Map());

  React.useEffect(() => {
    setMounted(true);

    return () => {
      autoCloseTimers.current.forEach((timerId) =>
        window.clearTimeout(timerId),
      );
      removeTimers.current.forEach((timerId) => window.clearTimeout(timerId));
      autoCloseTimers.current.clear();
      removeTimers.current.clear();
    };
  }, []);

  const clearToastTimers = React.useCallback((id: string) => {
    const autoTimer = autoCloseTimers.current.get(id);
    if (autoTimer) {
      window.clearTimeout(autoTimer);
      autoCloseTimers.current.delete(id);
    }

    const removeTimer = removeTimers.current.get(id);
    if (removeTimer) {
      window.clearTimeout(removeTimer);
      removeTimers.current.delete(id);
    }
  }, []);

  const finalizeRemoveToast = React.useCallback(
    (id: string) => {
      clearToastTimers(id);
      setToasts((current) => current.filter((toast) => toast.id !== id));
    },
    [clearToastTimers],
  );

  const removeToast = React.useCallback(
    (id: string) => {
      setToasts((current) => {
        const target = current.find((toast) => toast.id === id);
        if (!target || target.closing) return current;

        const removeDelay = target.removeDelay ?? DEFAULT_REMOVE_DELAY;

        clearToastTimers(id);

        const next = current.map((toast) =>
          toast.id === id ? { ...toast, closing: true } : toast,
        );

        const timerId = window.setTimeout(() => {
          finalizeRemoveToast(id);
        }, removeDelay);

        removeTimers.current.set(id, timerId);

        return next;
      });
    },
    [clearToastTimers, finalizeRemoveToast],
  );

  const showToast = React.useCallback(
    ({
      title,
      description,
      variant = "info",
      icon,
      duration = DEFAULT_DURATION,
      position = DEFAULT_POSITION,
      animation = DEFAULT_ANIMATION,
      removeDelay = DEFAULT_REMOVE_DELAY,
      swipeToClose = DEFAULT_SWIPE_TO_CLOSE,
      swipeDirection,
    }: ShowToastInput) => {
      const id = createToastId();

      setToasts((current) => [
        {
          id,
          title,
          description,
          variant,
          icon,
          duration,
          position,
          animation,
          removeDelay,
          swipeToClose,
          swipeDirection: swipeDirection ?? getSwipeDirection(position),
          closing: false,
        },
        ...current,
      ]);

      if (duration !== Infinity && duration > 0) {
        const timerId = window.setTimeout(() => {
          removeToast(id);
        }, duration);

        autoCloseTimers.current.set(id, timerId);
      }

      return id;
    },
    [removeToast],
  );

  const clearToasts = React.useCallback(() => {
    autoCloseTimers.current.forEach((timerId) => window.clearTimeout(timerId));
    removeTimers.current.forEach((timerId) => window.clearTimeout(timerId));
    autoCloseTimers.current.clear();
    removeTimers.current.clear();
    setToasts([]);
  }, []);

  const value = React.useMemo<ToastContextValue>(
    () => ({
      showToast,
      success: (description, options) =>
        showToast({ ...options, description, variant: "success" }),
      error: (description, options) =>
        showToast({ ...options, description, variant: "error" }),
      warning: (description, options) =>
        showToast({ ...options, description, variant: "warning" }),
      info: (description, options) =>
        showToast({ ...options, description, variant: "info" }),
      removeToast,
      clearToasts,
    }),
    [showToast, removeToast, clearToasts],
  );

  const groupedToasts = React.useMemo(
    () => ({
      "top-left": toasts.filter((toast) => toast.position === "top-left"),
      "top-right": toasts.filter((toast) => toast.position === "top-right"),
      "bottom-left": toasts.filter((toast) => toast.position === "bottom-left"),
      "bottom-right": toasts.filter(
        (toast) => toast.position === "bottom-right",
      ),
    }),
    [toasts],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}

      {mounted
        ? createPortal(
            <>
              {(Object.keys(groupedToasts) as ToastPosition[]).map(
                (position) => {
                  const items = groupedToasts[position];
                  if (!items.length) return null;

                  return (
                    <div
                      key={position}
                      className={getContainerClasses(position)}
                    >
                      {items.map((toast) => (
                        <Toast
                          key={toast.id}
                          variant={toast.variant}
                          title={toast.title}
                          description={toast.description}
                          icon={toast.icon}
                          onClose={() => removeToast(toast.id)}
                          swipeToClose={toast.swipeToClose}
                          swipeDirection={
                            toast.swipeDirection ??
                            getSwipeDirection(
                              toast.position ?? DEFAULT_POSITION,
                            )
                          }
                          closing={toast.closing}
                          animationKind={toast.animation ?? DEFAULT_ANIMATION}
                        />
                      ))}
                    </div>
                  );
                },
              )}
            </>,
            document.body,
          )
        : null}
    </ToastContext.Provider>
  );
}

export { ToastContext };
