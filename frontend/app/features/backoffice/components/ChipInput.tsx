import { useRef, useState, type KeyboardEvent, type ClipboardEvent } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface ChipInputProps {
  value: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  /**
   * Return a message to reject an entry, or null to accept it. Rejected
   * text stays in the field so it can be corrected rather than retyped.
   */
  validate?: (entry: string) => string | null;
  /** Wording for the duplicate case, which is domain-specific. */
  duplicateMessage?: string;
  disabled?: boolean;
}

/**
 * A list of short values entered one at a time, each shown as a removable
 * chip.
 *
 * Replaces a comma-separated text field, which had two problems beyond
 * looking cramped: nothing told you where one value ended and the next
 * began, and nothing checked them. An admin could type a word into an
 * IP allowlist and save a key that would then be refused from every
 * address on earth, with no hint as to why.
 *
 * Commit on Enter, comma, or blur; Backspace on an empty field removes
 * the last chip; pasting a comma- or space-separated list adds them all,
 * which is how these values usually arrive.
 */
export function ChipInput({
  value,
  onChange,
  placeholder,
  validate,
  duplicateMessage = "Cette valeur est déjà dans la liste.",
  disabled = false,
}: ChipInputProps) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  /** Returns true when the entry was accepted, so callers know whether to
   * clear the field. */
  const commit = (raw: string): boolean => {
    const entry = raw.trim();
    if (!entry) return true;

    if (value.some((existing) => existing.toLowerCase() === entry.toLowerCase())) {
      setError(duplicateMessage);
      return false;
    }

    const invalid = validate?.(entry) ?? null;
    if (invalid) {
      setError(invalid);
      return false;
    }

    setError(null);
    onChange([...value, entry]);
    return true;
  };

  const remove = (entry: string) => {
    setError(null);
    onChange(value.filter((existing) => existing !== entry));
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      if (commit(draft)) setDraft("");
      return;
    }

    // Backspace on an empty field pulls the last chip back for editing
    // rather than just deleting it — a typo is usually worth fixing, not
    // retyping.
    if (event.key === "Backspace" && draft === "" && value.length > 0) {
      const last = value[value.length - 1];
      remove(last);
      setDraft(last);
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData.getData("text");
    if (!/[,\s]/.test(text)) return;

    event.preventDefault();
    const entries = text.split(/[,\s]+/).map((part) => part.trim()).filter(Boolean);

    const accepted: string[] = [];
    let firstError: string | null = null;
    for (const entry of entries) {
      const known = [...value, ...accepted];
      if (known.some((existing) => existing.toLowerCase() === entry.toLowerCase())) {
        continue;
      }
      const invalid = validate?.(entry) ?? null;
      if (invalid) {
        firstError ??= invalid;
        continue;
      }
      accepted.push(entry);
    }

    if (accepted.length > 0) onChange([...value, ...accepted]);
    setError(firstError);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div
        onClick={() => inputRef.current?.focus()}
        className={cn(
          "flex min-h-[52px] w-full flex-wrap items-center gap-2 rounded-[35px] border-[1.5px] px-4 py-2 transition-colors",
          disabled
            ? "cursor-not-allowed border-transparent bg-neutral-100"
            : "cursor-text bg-background-subtle",
          error
            ? "border-error"
            : focused
              ? "border-2 border-accent"
              : "border-transparent",
        )}
      >
        {value.map((entry) => (
          <span
            key={entry}
            className="flex items-center gap-1.5 rounded-full bg-navy-50 py-1 pl-3 pr-1.5 text-body-sm font-medium text-primary"
          >
            {entry}
            {!disabled && (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  remove(entry);
                }}
                aria-label={`Retirer ${entry}`}
                className="rounded-full p-0.5 text-primary/70 transition-colors hover:bg-navy-100 hover:text-primary"
              >
                <X className="size-3.5" />
              </button>
            )}
          </span>
        ))}

        <input
          ref={inputRef}
          type="text"
          value={draft}
          disabled={disabled}
          onChange={(event) => {
            setDraft(event.target.value);
            if (error) setError(null);
          }}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          onFocus={() => setFocused(true)}
          // Committing on blur too, so a value left in the field isn't
          // silently dropped when the form is saved.
          onBlur={() => {
            setFocused(false);
            if (commit(draft)) setDraft("");
          }}
          placeholder={value.length === 0 ? placeholder : ""}
          className="h-9 min-w-32 flex-1 bg-transparent font-sans text-body text-foreground outline-none placeholder:text-foreground-secondary disabled:cursor-not-allowed"
        />
      </div>

      {error && <p className="text-caption text-error">{error}</p>}
    </div>
  );
}
