import { forwardRef, type ChangeEvent, type FocusEventHandler } from "react";
import { cn } from "@/lib/utils";
import { PHONE_TN_LOCAL_DIGITS } from "@/lib/validation";

// Store is Tunisia-only for now (see DESIGN-TOKENS/currency being fixed to
// TND) — a fixed prefix instead of a full country picker.
const COUNTRY_CODE = "+216";

export interface PhoneInputProps {
  /** Full value, e.g. "+21699999999" — the country code is always kept in
   * sync automatically, callers never need to prepend it themselves. */
  value?: string;
  onChange?: (value: string) => void;
  onBlur?: FocusEventHandler<HTMLInputElement>;
  name?: string;
  placeholder?: string;
  disabled?: boolean;
  error?: boolean;
  className?: string;
}

/**
 * Phone input with the "+216" country code shown as a fixed label to the
 * left, so the admin only ever types the local number. `value`/`onChange`
 * carry the full "+216XXXXXXXX" string — the code is added automatically
 * in the background rather than being something callers manage.
 *
 * Controlled by design (not a thin wrapper around native uncontrolled
 * `register()`  spreading) — the displayed digits and the stored value
 * must diverge (one has the prefix, one doesn't), which only a controlled
 * value/onChange pair can do cleanly. Pair with react-hook-form's
 * `Controller` where a plain `{...register(...)}` spread was used before.
 */
export const PhoneInput = forwardRef<HTMLInputElement, PhoneInputProps>(
  ({ value = "", onChange, onBlur, name, placeholder, disabled, error, className }, ref) => {
    const localDigits = value.replace(/^\+?216/, "").replace(/\D/g, "");

    function handleChange(event: ChangeEvent<HTMLInputElement>) {
      // Truncated rather than rejected: a pasted number carrying its
      // own 00216 or an extra digit should land as the right eight,
      // not refuse the paste with nothing shown.
      const digits = event.target.value
        .replace(/\D/g, "")
        .slice(0, PHONE_TN_LOCAL_DIGITS);
      onChange?.(digits ? `${COUNTRY_CODE}${digits}` : "");
    }

    return (
      <div
        className={cn(
          "flex h-[52px] w-full items-center gap-2.5 rounded-[35px] border-[1.5px] border-transparent bg-background-subtle px-4 transition-colors",
          "focus-within:border-2 focus-within:border-accent",
          error && "border-error focus-within:border-error",
          disabled && "cursor-not-allowed bg-neutral-100",
          className,
        )}
      >
        <span className="shrink-0 font-sans text-[16px] text-foreground-secondary">
          {COUNTRY_CODE}
        </span>
        <span className="h-5 w-px shrink-0 bg-border" aria-hidden="true" />
        <input
          ref={ref}
          name={name}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          value={localDigits}
          onChange={handleChange}
          onBlur={onBlur}
          placeholder={placeholder}
          disabled={disabled}
          className="w-full min-w-0 bg-transparent font-sans text-[16px] leading-tight text-foreground outline-none placeholder:text-foreground-secondary"
        />
      </div>
    );
  },
);
PhoneInput.displayName = "PhoneInput";
