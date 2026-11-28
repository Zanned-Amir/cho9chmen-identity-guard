import { Children, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ButtonHTMLAttributes, ReactElement, ReactNode } from "react";
import { createPortal } from "react-dom";
import { cva, type VariantProps } from "class-variance-authority";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { ArrowDownIcon, CheckedIcon } from "@/assets/svg";
import { Avatar } from "./avatar";

const selectVariants = cva(
  "relative h-13 w-full cursor-pointer rounded-[14px] border-[1.5px] bg-background px-4 py-3 pr-12 font-sans text-[16px] leading-tight text-foreground outline-none transition-colors",
  {
    variants: {
      state: {
        default: "border-border",
        open: "border-accent border-2",
        error: "border-error",
      },
    },
    defaultVariants: {
      state: "default",
    },
  },
);

export interface SelectProps
  extends
    Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onChange">,
    VariantProps<typeof selectVariants> {
  error?: boolean;
  defaultValue?: string;
  value?: string;
  onChange?: (value: string) => void;
  defaultOpen?: boolean;
  children: ReactNode;
  /** Adds a search input above the option list and filters by label — for
   * long lists (categories, suppliers…) that would otherwise overflow the
   * dropdown with no way to narrow them down. Off by default so every
   * existing plain `<Select>` usage is unaffected. */
  searchable?: boolean;
  searchPlaceholder?: string;
  /** Shown on the trigger when nothing is selected yet. */
  placeholder?: string;
}

export function Select({
  className,
  state,
  error,
  defaultValue,
  value: controlledValue,
  onChange,
  defaultOpen = false,
  children,
  searchable = false,
  searchPlaceholder = "Rechercher…",
  placeholder = "Sélectionner…",
  ...props
}: SelectProps) {
  const options = Children.toArray(children)
    .map((child) => {
      if (!child || typeof child !== "object" || !("props" in child)) {
        return null;
      }

      const option = child as ReactElement<{
        value?: string;
        children?: ReactNode;
        disabled?: boolean;
        "data-image"?: string;
      }>;
      return {
        value: option.props.value ?? "",
        label:
          typeof option.props.children === "string"
            ? option.props.children
            : String(option.props.children ?? ""),
        // A plain `disabled` attribute on `<option>` — same as native
        // `<select>` — for a choice that's real but currently unavailable
        // (e.g. a payment method turned off in store settings). Shown, not
        // hidden, so the admin can see *why* something isn't selectable
        // instead of the option silently vanishing.
        disabled: option.props.disabled ?? false,
        // Opt-in per option via a `data-image` attribute (valid on a plain
        // `<option>`, unlike a custom `image` prop) — so a product/
        // category/brand picker can show a thumbnail next to each choice
        // instead of a name alone, without touching every other `<Select>`
        // in the app that doesn't pass one.
        image: option.props["data-image"],
      };
    })
    .filter(
      (
        option,
      ): option is {
        value: string;
        label: string;
        disabled: boolean;
        image: string | undefined;
      } => Boolean(option && option.value),
    );

  // Only reserves the thumbnail slot when at least one option actually
  // carries one — a select with no images passed stays exactly as before.
  const hasImages = options.some((option) => option.image !== undefined);

  const [internalValue, setInternalValue] = useState(
    controlledValue ?? defaultValue ?? options[0]?.value ?? "",
  );
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [query, setQuery] = useState("");

  // The dropdown panel is portaled to <body> (see the createPortal call
  // below) instead of living inside this wrapper's own `relative` box —
  // a plain `position: absolute` panel gets silently clipped by any
  // ancestor with `overflow: hidden`, which every Modal has (needed for
  // its own rounded corners/scroll containment), so a Select opened near
  // the bottom of a modal used to have its option list cut off mid-list.
  // Position is computed from the trigger's live bounding rect instead.
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuPosition, setMenuPosition] = useState<{
    top: number;
    left: number;
    width: number;
    placement: "below" | "above";
  } | null>(null);

  useLayoutEffect(() => {
    if (!isOpen || !triggerRef.current) return;

    function updatePosition() {
      const rect = triggerRef.current!.getBoundingClientRect();
      const estimatedMenuHeight = 280; // max-h-64 (256px) + search row margin
      const spaceBelow = window.innerHeight - rect.bottom;
      const placement =
        spaceBelow < estimatedMenuHeight && rect.top > spaceBelow ? "above" : "below";

      setMenuPosition({
        top: placement === "below" ? rect.bottom + 8 : rect.top - 8,
        left: rect.left,
        width: rect.width,
        placement,
      });
    }

    updatePosition();
    // Modals scroll their own content, not the window — capture phase
    // catches that scroll too, not just a window-level one.
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [isOpen]);

  // Closes on a press anywhere else (including another Select's trigger) or
  // Escape, so only one dropdown is ever open at a time.
  useEffect(() => {
    if (!isOpen) return;
    function close() {
      setIsOpen(false);
      setQuery("");
    }
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      close();
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  const visibleOptions =
    searchable && query
      ? options.filter((option) =>
          option.label.toLowerCase().includes(query.toLowerCase()),
        )
      : options;

  const resolvedState = error
    ? "error"
    : isOpen
      ? "open"
      : (state ?? "default");
  const selectedValue = controlledValue ?? internalValue;
  // No `?? options[0]` fallback here on purpose — a controlled Select with
  // a value that doesn't match any option (typically "", meaning "nothing
  // chosen yet") must show the placeholder, not silently look pre-filled
  // with whatever option happens to be first (e.g. a governorate picker
  // visually defaulting to "Ariana" before the admin ever touched it —
  // real, reported ambiguity bug). `internalValue` itself already
  // initializes to the first option for a genuinely uncontrolled Select
  // with options available at mount, so this never hides a legitimate case.
  const selectedOption = options.find((option) => option.value === selectedValue);

  function handleSelect(option: { value: string; disabled: boolean }) {
    if (option.disabled) return;
    setInternalValue(option.value);
    onChange?.(option.value);
    setIsOpen(false);
    setQuery("");
  }

  function toggleOpen() {
    setIsOpen((open) => {
      if (open) setQuery("");
      return !open;
    });
  }

  return (
    // `className` is applied here too, not just on the trigger button below
    // — this outer div is the actual flex/grid item as far as a parent
    // layout is concerned (the button is just its child), so a caller
    // passing e.g. `className="w-32 shrink-0"` to sit a Select next to a
    // sibling in a row was silently getting a full-width Select anyway:
    // the width utility only ever reached the button, while this wrapper's
    // hardcoded `w-full` kept claiming all the row's space regardless.
    <div className={cn("relative w-full", className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={isOpen}
        aria-invalid={error || undefined}
        onClick={toggleOpen}
        className={cn(
          selectVariants({ state: resolvedState }),
          "flex w-full items-center text-left focus:border-accent focus:border-2",
          resolvedState === "error" && "focus:border-error",
          // Width utilities in `className` (the common case, e.g. "w-32
          // shrink-0") are harmless to repeat here — this button already
          // fills whatever width the outer div above was just constrained
          // to. Kept so any *other* class a caller passes (a border color
          // tweak, alignment, …) still reaches the actual trigger element.
          className,
        )}
        {...props}
      >
        <span className={cn("flex min-w-0 items-center gap-2", !selectedOption && "text-foreground-muted")}>
          {hasImages && (
            <Avatar src={selectedOption?.image} name={selectedOption?.label} size="sm" className="shrink-0" />
          )}
          <span className="truncate">{selectedOption?.label ?? placeholder}</span>
        </span>
        <ArrowDownIcon
          className={cn(
            "absolute right-4 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-foreground-secondary transition-transform",
            isOpen && "rotate-180",
          )}
        />
      </button>

      {isOpen && menuPosition && createPortal(
        <div
          ref={menuRef}
          style={{
            position: "fixed",
            top: menuPosition.top,
            left: menuPosition.left,
            width: menuPosition.width,
            transform: menuPosition.placement === "above" ? "translateY(-100%)" : undefined,
          }}
          className="z-50 overflow-hidden rounded-[14px] border border-border bg-background shadow-[0_10px_30px_rgba(13,40,83,0.08)]"
        >
          {searchable && (
            <div className="relative border-b border-border p-2">
              <Search className="pointer-events-none absolute left-5 top-1/2 size-4 -translate-y-1/2 text-foreground-muted" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onClick={(event) => event.stopPropagation()}
                placeholder={searchPlaceholder}
                className="h-9 w-full rounded-lg bg-background-subtle pl-8 pr-3 font-sans text-body-sm text-foreground outline-none placeholder:text-foreground-secondary"
              />
            </div>
          )}
          {/* Capped + scrollable — long lists (categories, suppliers…)
              otherwise overflow past the viewport with no way to reach the
              rest of the options. */}
          <div className="max-h-64 overflow-y-auto">
            {visibleOptions.length === 0 ? (
              <p className="px-4 py-3 text-body-sm text-foreground-muted">
                Aucun résultat.
              </p>
            ) : (
              visibleOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  disabled={option.disabled}
                  aria-disabled={option.disabled}
                  onClick={() => handleSelect(option)}
                  className={cn(
                    "flex w-full items-center justify-between px-4 py-3 text-left font-sans text-body-sm transition-colors",
                    option.disabled
                      ? "cursor-not-allowed text-foreground-muted"
                      : "hover:bg-background-subtle",
                    option.value === selectedValue &&
                      !option.disabled &&
                      "bg-background-subtle text-foreground",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {hasImages && (
                      <Avatar src={option.image} name={option.label} size="sm" className="shrink-0" />
                    )}
                    <span className="truncate">{option.label}</span>
                    {option.disabled && (
                      <span className="shrink-0 text-caption text-foreground-muted">
                        (Désactivé)
                      </span>
                    )}
                  </span>
                  {option.value === selectedValue && !option.disabled && (
                    <span className="flex items-center gap-2 text-caption text-accent">
                      <CheckedIcon className="h-3 w-3 text-accent" />
                      Selected
                    </span>
                  )}
                </button>
              ))
            )}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

Select.displayName = "Select";
