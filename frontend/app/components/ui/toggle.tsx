import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export interface ToggleProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "onChange"
> {
  pressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
}

const Toggle = forwardRef<HTMLButtonElement, ToggleProps>(
  ({ className, pressed = false, onPressedChange, ...props }, ref) => {
    return (
      <button
        type="button"
        role="switch"
        aria-checked={pressed}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:pointer-events-none disabled:opacity-50",
          pressed ? "bg-primary" : "bg-neutral-400",
          className,
        )}
        onClick={() => onPressedChange?.(!pressed)}
        ref={ref}
        {...props}
      >
        <span
          className={cn(
            "pointer-events-none block size-[18px] rounded-full bg-white shadow-sm transition-transform",
            pressed ? "translate-x-[22px]" : "translate-x-[3px]",
          )}
        />
      </button>
    );
  },
);
Toggle.displayName = "Toggle";

export { Toggle };
