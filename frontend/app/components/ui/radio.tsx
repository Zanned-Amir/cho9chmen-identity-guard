import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export interface RadioProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type"
> {
  selected?: boolean;
  onSelect?: () => void;
}

const Radio = forwardRef<HTMLInputElement, RadioProps>(
  ({ className, selected = false, onSelect, ...props }, ref) => {
    return (
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        className={cn(
          "inline-flex items-center justify-center size-5 rounded-full border-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
          selected
            ? "border-primary"
            : "border-neutral-400 hover:border-primary",
          className,
        )}
        onClick={onSelect}
      >
        {selected && <span className="size-2.5 rounded-full bg-primary" />}
        <input
          type="radio"
          ref={ref}
          className="sr-only"
          checked={selected}
          onChange={() => {}}
          {...props}
        />
      </button>
    );
  },
);
Radio.displayName = "Radio";

export { Radio };
