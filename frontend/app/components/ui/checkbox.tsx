import { forwardRef, type InputHTMLAttributes } from "react";
import { CheckedIcon, MinusIcon } from "@/assets/svg";
import { cn } from "@/lib/utils";

export type CheckedState = boolean | "indeterminate";

export interface CheckboxProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "checked"
> {
  checked?: CheckedState;
  onCheckedChange?: (checked: CheckedState) => void;
}

const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, checked = false, onCheckedChange, disabled, ...props }, ref) => {
    const isChecked = checked === true;
    const isIndeterminate = checked === "indeterminate";

    return (
      <button
        type="button"
        role="checkbox"
        aria-checked={isIndeterminate ? "mixed" : isChecked}
        aria-disabled={disabled}
        disabled={disabled}
        className={cn(
          "inline-flex items-center justify-center size-5 rounded-md border-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
          isChecked || isIndeterminate
            ? "bg-primary border-primary"
            : "bg-white border-neutral-400 hover:border-primary",
          disabled && "cursor-not-allowed opacity-50 hover:border-neutral-400",
          className,
        )}
        onClick={() => {
          if (disabled) return;
          if (onCheckedChange) {
            if (isIndeterminate) onCheckedChange(true);
            else onCheckedChange(!isChecked);
          }
        }}
      >
        {isChecked && <CheckedIcon className="size-3.5 text-white" />}
        {isIndeterminate && <MinusIcon className="w-2.25 h-0.5 text-white" />}
        <input
          type="checkbox"
          ref={ref}
          className="sr-only"
          checked={isChecked}
          disabled={disabled}
          onChange={() => {}}
          {...props}
        />
      </button>
    );
  },
);
Checkbox.displayName = "Checkbox";

export { Checkbox };
