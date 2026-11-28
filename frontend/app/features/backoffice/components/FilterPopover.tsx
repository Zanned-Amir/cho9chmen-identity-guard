import { useState, type InputHTMLAttributes } from "react";
import { Search } from "lucide-react";
import { SliderHorizontalIcon } from "@/assets/svg";
import { Button, Chip, CountBadge, Popover, PopoverContent, PopoverTrigger, Sheet } from "@/components/ui";
import { useIsMobile } from "@/lib/hooks/use-mobile";

/** Sentinel for "this relation is not set" — the Sans marque / Sans
 * catégorie chips. Distinct from "all" (and from absent), which mean
 * no filter at all. Real options carry numeric ids as strings, so this
 * can never collide with one. */
export const NO_RELATION_VALUE = "none";

export interface FilterOption {
  value: string;
  label: string;
}

/**
 * How a range group's two ends are carried in the single string every
 * filter value is: "min:max", either side allowed to be empty. "5:" is
 * "5 DT and up", ":20" is "up to 20 DT", and "all" or "" is no filter at
 * all, exactly as for a chip group.
 */
export const RANGE_SEPARATOR = ":";

export function parseRange(value: string | undefined): [string, string] {
  if (!value || value === "all") return ["", ""];
  const [min = "", max = ""] = value.split(RANGE_SEPARATOR);
  return [min, max];
}

export function formatRange(min: string, max: string): string {
  const from = min.trim();
  const to = max.trim();
  return from === "" && to === "" ? "all" : `${from}${RANGE_SEPARATOR}${to}`;
}

export interface FilterGroup {
  key: string;
  label: string;
  /**
   * "chips" (the default) offers a fixed set to pick one of; "range"
   * offers two number boxes. A price is the obvious case — "between 5 and
   * 20 DT" is not a list anybody could enumerate as chips.
   */
  type?: "chips" | "range";
  /** Required for a chip group, unused by a range. */
  options?: FilterOption[];
  /** Shown after each box in a range group, e.g. "DT". */
  unit?: string;
  /** Adds a search input above this group's chips and filters them by
   * label — for groups that can have many options (Marque, Catégorie…)
   * where scanning/scrolling a long chip list isn't a great experience. */
  searchable?: boolean;
  /** How many chips to render before the rest are search-only. Defaults
   * to 6 for a searchable group: a catalogue with 40 categories turned
   * this popover into a wall of chips, and the useful ones were never
   * the 37th. Ignored while a search is active — then you see every
   * match. */
  maxVisibleOptions?: number;
}

interface FilterPopoverProps {
  groups: FilterGroup[];
  /** Selected value per group key — "all" (or absent) means no filter. */
  values: Record<string, string>;
  onApply: (values: Record<string, string>) => void;
}

/** One end of a range: a number box with its unit sitting inside it, so
 * two of them and the word "à" still fit the popover's width. */
function RangeBox({
  value,
  onChange,
  placeholder,
  unit,
  ...rest
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  unit?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return (
    <div className="relative flex flex-1 items-center">
      <input
        {...rest}
        type="number"
        min="0"
        step="0.001"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="h-9 w-full rounded-lg border border-border bg-white pl-3 pr-9 font-sans text-body-sm text-foreground outline-none placeholder:text-foreground-secondary focus:border-primary"
      />
      {unit && (
        <span className="pointer-events-none absolute right-3 text-caption text-foreground-muted">
          {unit}
        </span>
      )}
    </div>
  );
}

/**
 * Generic "Filtres" popover — matches Figma's "Filtres · popover (ouvert)"
 * (node 2113:62450): grouped single-select chips, Réinitialiser + Appliquer.
 * Each page supplies its own `groups` (e.g. Members: statut; Sessions:
 * statut) and owns the resulting query params — this component only manages
 * the draft/open state and hands the committed selection back on Apply.
 */
export function FilterPopover({ groups, values, onApply }: FilterPopoverProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>(values);
  const [groupSearch, setGroupSearch] = useState<Record<string, string>>({});
  const isMobile = useIsMobile();

  // Re-sync the draft from the committed values every time the popover
  // opens, so closing without applying never leaks an edit. Done in the
  // open/close event handler (not an effect) — setState belongs there.
  const handleOpenChange = (next: boolean) => {
    if (next) setDraft(values);
    setGroupSearch({});
    setOpen(next);
  };

  const activeCount = groups.filter(
    (group) => values[group.key] && values[group.key] !== "all",
  ).length;

  const setDraftValue = (key: string, value: string) =>
    setDraft((d) => ({ ...d, [key]: value }));

  // Commits, rather than only clearing the draft. Both "Réinitialiser"
  // links used to touch draft state alone, so the chips visibly cleared
  // while the table stayed filtered — and closing the popover without
  // pressing Appliquer threw the reset away entirely. Resetting is a
  // decision in itself, so it applies straight away; the popover stays
  // open so you can see the list behind it come back.
  const handleReset = () => {
    const cleared = Object.fromEntries(groups.map((group) => [group.key, "all"]));
    setDraft(cleared);
    setGroupSearch({});
    onApply(cleared);
  };

  const handleApply = () => {
    onApply(draft);
    setOpen(false);
  };

  const panel = (
    <>
      <div className="flex shrink-0 items-center justify-between">
        <p className="text-title text-foreground">Filtres</p>
        <button
          type="button"
          onClick={handleReset}
          className="text-body-sm font-medium text-accent hover:underline"
        >
          Réinitialiser
        </button>
      </div>
          {/* The only part that scrolls internally — a group with many
              options (e.g. Catégorie) grows this, not the popover itself,
              which PopoverContent already caps to whatever room Radix found
              between the trigger and the viewport edge. `flex-1 min-h-0`
              (not a hardcoded max-height) is what lets this shrink to fit
              that cap on a short screen instead of pushing Réinitialiser/
              Appliquer below it. */}
          <div className="flex min-h-0 flex-1 flex-col gap-4.5 overflow-y-auto pr-1">
            {groups.map((group) => {
              const query = groupSearch[group.key] ?? "";
              const searching = Boolean(group.searchable && query.trim());
              const allOptions = group.options ?? [];
              const matchedOptions = searching
                ? allOptions.filter((option) =>
                    option.label.toLowerCase().includes(query.trim().toLowerCase()),
                  )
                : allOptions;
  
              // Only the idle list is capped — once you type, every match
              // shows, which is the whole point of the search box.
              const limit = searching
                ? undefined
                : (group.maxVisibleOptions ?? (group.searchable ? 6 : undefined));
              const capped = limit ? matchedOptions.slice(0, limit) : matchedOptions;
  
              // The active filter has to stay on screen even when it sits
              // past the cap, or the popover would claim nothing is
              // selected while the table says otherwise.
              const selected = draft[group.key] ?? "all";
              const selectedOption =
                limit && !capped.some((option) => option.value === selected)
                  ? matchedOptions.find((option) => option.value === selected)
                  : undefined;
              const visibleOptions = selectedOption ? [...capped, selectedOption] : capped;
              const hiddenCount = matchedOptions.length - visibleOptions.length;
  
              if (group.type === "range") {
                const [min, max] = parseRange(draft[group.key]);
                return (
                  <div key={group.key} className="flex flex-col gap-2.5">
                    <p className="text-overline text-foreground-secondary">
                      {group.label}
                    </p>
                    <div className="flex items-center gap-2">
                      <RangeBox
                        aria-label={`${group.label} — minimum`}
                        placeholder="Min"
                        unit={group.unit}
                        value={min}
                        onChange={(next) =>
                          setDraftValue(group.key, formatRange(next, max))
                        }
                      />
                      <span className="text-body-sm text-foreground-muted">à</span>
                      <RangeBox
                        aria-label={`${group.label} — maximum`}
                        placeholder="Max"
                        unit={group.unit}
                        value={max}
                        onChange={(next) =>
                          setDraftValue(group.key, formatRange(min, next))
                        }
                      />
                    </div>
                  </div>
                );
              }
  
              return (
                <div key={group.key} className="flex flex-col gap-2.5">
                  <p className="text-overline text-foreground-secondary">{group.label}</p>
  
                  {group.searchable && (
                    <div className="relative flex items-center">
                      <Search className="pointer-events-none absolute left-3 size-3.5 text-foreground-muted" />
                      <input
                        type="text"
                        value={query}
                        onChange={(event) =>
                          setGroupSearch((s) => ({ ...s, [group.key]: event.target.value }))
                        }
                        placeholder={`Rechercher : ${group.label.toLowerCase()}…`}
                        className="h-9 w-full rounded-lg border border-border bg-white pl-8 pr-3 font-sans text-body-sm text-foreground outline-none placeholder:text-foreground-secondary focus:border-primary"
                      />
                    </div>
                  )}
  
                  <div className="flex flex-wrap gap-2">
                    {group.searchable && visibleOptions.length === 0 ? (
                      <p className="text-caption text-foreground-muted">Aucun résultat.</p>
                    ) : (
                      visibleOptions.map((option) => (
                        <Chip
                          key={option.value}
                          type="button"
                          selected={selected === option.value}
                          onClick={() =>
                            setDraft((d) => ({ ...d, [group.key]: option.value }))
                          }
                        >
                          {option.label}
                        </Chip>
                      ))
                    )}
                  </div>
  
                  {hiddenCount > 0 && (
                    <p className="text-caption text-foreground-muted">
                      +{hiddenCount} autre{hiddenCount > 1 ? "s" : ""}. Utilisez la
                      recherche ci-dessus pour les trouver.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
  
      <div className="h-px w-full shrink-0 bg-border" />

      <div className="flex shrink-0 flex-col-reverse gap-2.5 md:flex-row md:items-center md:justify-between md:gap-3">
        <Button variant="ghost" onClick={handleReset} className="w-full md:w-auto">
          Réinitialiser
        </Button>
        <Button variant="primary" onClick={handleApply} className="w-full md:w-auto">
          Appliquer
        </Button>
      </div>
    </>
  );

  const trigger = (
    <Button
      variant="secondary"
      className="relative"
      // On desktop PopoverTrigger (Radix) wires the click that opens the
      // popover. On mobile this same button renders standalone next to
      // Sheet below, with nothing else to open it — without this it was
      // a button that visibly did nothing when tapped.
      onClick={isMobile ? () => handleOpenChange(true) : undefined}
    >
      <SliderHorizontalIcon className="h-[18px] w-[18px]" />
      {/* Icon only on a phone, as the mobile designs have it: the
          glyph carries the meaning and the count sits on it. */}
      <span className="hidden md:inline">Filtres</span>
      <CountBadge
        count={activeCount}
        tone="accent"
        className="absolute -right-1.5 -top-1.5"
      />
    </Button>
  );

  // A sheet on a phone, a popover from md up. A panel anchored to a 40px
  // button is most of a small screen anyway, and the designs give every
  // panel there the same bottom sheet — so this borrows that container
  // rather than shrinking the popover into one.
  if (isMobile) {
    return (
      <>
        {trigger}
        <Sheet
          open={open}
          onClose={() => handleOpenChange(false)}
          className="max-h-[85vh] items-stretch gap-[18px] pb-[max(1.5rem,env(safe-area-inset-bottom))]"
        >
          {panel}
        </Sheet>
      </>
    );
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent className="w-[380px] max-w-[calc(100vw-2rem)] gap-[18px] p-5">
        {panel}
      </PopoverContent>
    </Popover>
  );
}