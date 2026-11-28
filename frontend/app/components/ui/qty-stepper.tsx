import { useState } from "react";

type QtyStepperSize = "sm" | "md";

interface QtyStepperProps {
  value?: number;
  min?: number;
  max?: number;
  size?: QtyStepperSize;
  onChange?: (value: number) => void;
  /** Lets the number be typed as well as stepped. Applied on blur or Enter,
   * so a caller that saves on every change gets one call, not one per
   * keystroke. */
  editable?: boolean;
  className?: string;
}

export function QtyStepper({
  value: controlledValue,
  min = 1,
  max = 99,
  size = "md",
  onChange,
  editable = false,
  className,
}: QtyStepperProps) {
  const [internalValue, setInternalValue] = useState(min);
  const value = controlledValue ?? internalValue;
  // What is being typed; null while the field is not being edited.
  const [draft, setDraft] = useState<string | null>(null);

  const isMinDisabled = value <= min;
  const isMaxDisabled = value >= max;

  const btnSize = size === "sm" ? "w-9 h-9" : "w-11 h-11";
  const midSize = size === "sm" ? "w-9 h-9" : "w-11 h-11";
  const inputSize = size === "sm" ? "w-12 h-9" : "w-16 h-11";
  const textSize = size === "sm" ? "text-sm" : "text-base";

  function handleChange(next: number) {
    const clamped = Math.min(Math.max(next, min), max);
    setInternalValue(clamped);
    onChange?.(clamped);
  }

  function commitDraft() {
    if (draft === null) return;
    setDraft(null);
    const parsed = Number.parseInt(draft, 10);
    // An emptied field keeps the previous value rather than jumping to min.
    if (Number.isNaN(parsed)) return;
    handleChange(parsed);
  }

  return (
    <div
      className={`inline-flex items-center overflow-hidden rounded-full border border-border ${className ?? ""}`}
    >
      <button
        type="button"
        onClick={() => handleChange(value - 1)}
        disabled={isMinDisabled}
        className={`${btnSize} flex items-center justify-center ${textSize} font-sans text-foreground disabled:text-foreground-muted transition-colors`}
        aria-label="Decrease quantity"
      >
        −
      </button>
      {editable ? (
        <input
          type="text"
          inputMode="numeric"
          aria-label="Quantité"
          value={draft ?? String(value)}
          onFocus={(event) => {
            setDraft(String(value));
            event.currentTarget.select();
          }}
          onChange={(event) => setDraft(event.target.value.replace(/\D/g, ""))}
          onBlur={commitDraft}
          onKeyDown={(event) => {
            // Applies the number instead of submitting the surrounding form
            // with the value from before it was typed.
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
          className={`${inputSize} border-x border-border bg-transparent text-center ${textSize} font-sans text-foreground outline-none transition-colors focus:bg-background-subtle`}
        />
      ) : (
        <div
          className={`${midSize} flex items-center justify-center ${textSize} font-sans text-foreground`}
        >
          {value}
        </div>
      )}
      <button
        type="button"
        onClick={() => handleChange(value + 1)}
        disabled={isMaxDisabled}
        className={`${btnSize} flex items-center justify-center ${textSize} font-sans text-foreground disabled:text-foreground-muted transition-colors`}
        aria-label="Increase quantity"
      >
        +
      </button>
    </div>
  );
}
