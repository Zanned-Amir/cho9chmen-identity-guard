import { useEffect, useState, type CSSProperties } from "react";
import { CalendarDays, ChevronDown } from "lucide-react";
import { DayPicker, type DateRange } from "react-day-picker";
import { fr } from "react-day-picker/locale";
import "react-day-picker/style.css";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/** "YYYY-MM-DD" ↔ a local-midnight Date, never through UTC — toISOString
 * would move a date back a day east of Greenwich. */
function parseDay(value: string): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : undefined;
}

function formatDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const displayFormat = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** Two months side by side where there is room, one on a phone. */
function useIsWide() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 768px)");
    setWide(query.matches);
    const onChange = (event: MediaQueryListEvent) => setWide(event.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return wide;
}

// react-day-picker's own stylesheet, recoloured with the design tokens.
const calendarTheme = {
  "--rdp-accent-color": "var(--color-primary)",
  "--rdp-accent-background-color": "var(--color-navy-50)",
  "--rdp-range_middle-background-color": "var(--color-navy-50)",
  "--rdp-range_middle-color": "var(--color-foreground)",
  "--rdp-today-color": "var(--color-accent-text)",
  "--rdp-day-height": "38px",
  "--rdp-day-width": "38px",
  "--rdp-day_button-height": "36px",
  "--rdp-day_button-width": "36px",
  "--rdp-nav-height": "38px",
} as CSSProperties;

export interface DateRangePickerProps {
  from: string;
  to: string;
  /** Called with both ends once "Appliquer" is pressed. */
  onChange: (from: string, to: string) => void;
  /** Longest range allowed, in days. */
  maxDays?: number;
  className?: string;
}

/**
 * A date range in one field that opens a calendar. The range is applied as
 * a whole, so picking the first day doesn't refetch anything on its own.
 */
export function DateRangePicker({
  from,
  to,
  onChange,
  maxDays,
  className,
}: DateRangePickerProps) {
  const isWide = useIsWide();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange | undefined>();

  const applied: DateRange = { from: parseDay(from), to: parseDay(to) };

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) setDraft(applied);
  }

  function apply() {
    if (!draft?.from) return;
    onChange(formatDay(draft.from), formatDay(draft.to ?? draft.from));
    setOpen(false);
  }

  const label =
    applied.from && applied.to
      ? `${displayFormat.format(applied.from)} – ${displayFormat.format(applied.to)}`
      : "Choisir des dates";

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        {/* Same shape as the Select beside it: white field, 1.5px border,
            14px radius, accent while open. */}
        <button
          type="button"
          className={cn(
            "flex h-13 items-center gap-3 rounded-[14px] border-[1.5px] bg-background px-4 text-left font-sans text-[15px] text-foreground transition-colors",
            open ? "border-accent" : "border-border hover:border-border-strong",
            className,
          )}
        >
          <CalendarDays className="size-4.5 shrink-0 text-foreground-muted" aria-hidden />
          <span className="whitespace-nowrap">{label}</span>
          <ChevronDown
            className={cn("size-4 shrink-0 text-foreground-muted transition-transform", open && "rotate-180")}
            aria-hidden
          />
        </button>
      </PopoverTrigger>

      <PopoverContent align="start" className="overflow-auto p-4">
        <DayPicker
          mode="range"
          locale={fr}
          weekStartsOn={1}
          numberOfMonths={isWide ? 2 : 1}
          defaultMonth={
            applied.to && isWide
              ? new Date(applied.to.getFullYear(), applied.to.getMonth() - 1, 1)
              : (applied.to ?? new Date())
          }
          selected={draft}
          onSelect={setDraft}
          max={maxDays ? maxDays - 1 : undefined}
          disabled={{ after: new Date() }}
          style={calendarTheme}
          className="text-body-sm"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-3">
          <span className="text-caption text-foreground-secondary">
            {draft?.from
              ? `${displayFormat.format(draft.from)} – ${draft.to ? displayFormat.format(draft.to) : "…"}`
              : "Sélectionnez le premier jour"}
            {maxDays ? ` · ${maxDays} jours max.` : ""}
          </span>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button variant="primary" size="sm" onClick={apply} disabled={!draft?.from}>
              Appliquer
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
