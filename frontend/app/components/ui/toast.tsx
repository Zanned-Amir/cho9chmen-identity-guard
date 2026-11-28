import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import {
  Info,
  CheckCircle2,
  AlertTriangle,
  CircleAlert,
  X,
} from "lucide-react";
import { cn } from "~/lib/utils";

const toastVariants = cva(
  "pointer-events-auto flex w-full max-w-[400px] select-none items-start gap-3 rounded-xl border px-4 py-3 shadow-lg touch-pan-y",
  {
    variants: {
      variant: {
        success: "border-green-300 bg-green-50 text-green-700",
        error: "border-red-300 bg-red-50 text-red-700",
        warning: "border-amber-300 bg-amber-50 text-amber-700",
        info: "border-navy-200 bg-navy-50 text-navy-700",
      },
    },
    defaultVariants: { variant: "info" },
  },
);

const iconContainerVariants = cva(
  "flex h-6 w-6 shrink-0 items-center justify-center",
  {
    variants: {
      variant: {
        success: "text-green-500",
        error: "text-red-500",
        warning: "text-amber-500",
        info: "text-navy-500",
      },
    },
    defaultVariants: { variant: "info" },
  },
);

const closeButtonVariants = cva(
  "pointer-events-auto ml-auto shrink-0 rounded-lg p-2 transition-colors",
  {
    variants: {
      variant: {
        success: "text-green-400 hover:bg-green-100",
        error: "text-red-400 hover:bg-red-100",
        warning: "text-amber-400 hover:bg-amber-100",
        info: "text-navy-400 hover:bg-navy-100",
      },
    },
    defaultVariants: { variant: "info" },
  },
);

type ToastVariant = NonNullable<VariantProps<typeof toastVariants>["variant"]>;
type SwipeDirection = "left" | "right" | "both";
type ToastAnimationKind = "slide" | "fade" | "zoom";

export interface ToastProps extends VariantProps<typeof toastVariants> {
  id?: string;
  title?: string;
  description: string;
  icon?: React.ReactNode;
  onClose?: () => void;
  className?: string;
  swipeToClose?: boolean;
  swipeDirection?: SwipeDirection;
  closing?: boolean;
  animationKind?: ToastAnimationKind;
}

function VariantIcon({ variant = "info" }: { variant?: ToastVariant }) {
  const className = "h-5 w-5";
  switch (variant) {
    case "success":
      return <CheckCircle2 className={className} strokeWidth={2} />;
    case "error":
      return <CircleAlert className={className} strokeWidth={2} />;
    case "warning":
      return <AlertTriangle className={className} strokeWidth={2} />;
    case "info":
    default:
      return <Info className={className} strokeWidth={2} />;
  }
}

export function Toast({
  variant,
  title,
  description,
  icon,
  onClose,
  className,
  swipeToClose = true,
  swipeDirection = "both",
  closing = false,
  animationKind = "slide",
}: ToastProps) {
  const resolvedVariant: ToastVariant = variant ?? "info";

  const [dragX, setDragX] = React.useState(0);
  const [dragging, setDragging] = React.useState(false);
  const [swipeDismissing, setSwipeDismissing] = React.useState<
    null | "left" | "right"
  >(null);

  const pointerIdRef = React.useRef<number | null>(null);
  const startXRef = React.useRef(0);
  const currentXRef = React.useRef(0);

  const threshold = 96;

  function canDismiss(direction: "left" | "right") {
    if (swipeDirection === "both") return true;
    return swipeDirection === direction;
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!swipeToClose || !onClose || closing) return;

    const target = e.target as HTMLElement;
    if (target.closest("button, a, input, textarea, select")) return;

    pointerIdRef.current = e.pointerId;
    startXRef.current = e.clientX;
    currentXRef.current = 0;
    setDragging(true);
    setSwipeDismissing(null);

    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging || pointerIdRef.current !== e.pointerId) return;

    const deltaX = e.clientX - startXRef.current;
    currentXRef.current = deltaX;

    if (
      (deltaX < 0 && !canDismiss("left")) ||
      (deltaX > 0 && !canDismiss("right"))
    ) {
      setDragX(deltaX * 0.2);
      return;
    }

    setDragX(deltaX);
  }

  function endGesture(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging || pointerIdRef.current !== e.pointerId) return;

    const deltaX = currentXRef.current;
    const direction: "left" | "right" = deltaX < 0 ? "left" : "right";
    const passed = Math.abs(deltaX) >= threshold && canDismiss(direction);

    setDragging(false);
    pointerIdRef.current = null;

    if (passed) {
      setSwipeDismissing(direction);
      setDragX(direction === "left" ? -480 : 480);

      window.setTimeout(() => {
        onClose?.();
      }, 200);

      return;
    }

    setDragX(0);
  }

  const isClosing = closing || swipeDismissing !== null;

  function getClosedTransform() {
    if (swipeDismissing === "left") return "translateX(-480px)";
    if (swipeDismissing === "right") return "translateX(480px)";

    if (animationKind === "zoom") return "scale(0.96)";
    if (animationKind === "fade") return "translateY(0)";
    return "translateY(-6px)";
  }

  const transform = dragging
    ? `translateX(${dragX}px)`
    : isClosing
      ? getClosedTransform()
      : "translateX(0px)";

  const opacity = isClosing ? 0 : 1;

  const style: React.CSSProperties = {
    transform,
    opacity,
    transition: dragging
      ? "none"
      : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease-out",
  };

  return (
    <div
      className={cn(toastVariants({ variant: resolvedVariant }), className)}
      role="alert"
      aria-live="polite"
      style={style}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endGesture}
      onPointerCancel={endGesture}
    >
      <span className={cn(iconContainerVariants({ variant: resolvedVariant }))}>
        {icon ?? <VariantIcon variant={resolvedVariant} />}
      </span>

      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {title ? <p className="text-label text-inherit">{title}</p> : null}
        <p className="text-body-sm text-inherit opacity-90">{description}</p>
      </div>

      {onClose ? (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className={cn(closeButtonVariants({ variant: resolvedVariant }))}
          aria-label="Fermer"
        >
          <X className="h-5 w-5" strokeWidth={2} />
        </button>
      ) : null}
    </div>
  );
}
