import { useState } from "react";
import { ArrowUpDown, Check } from "lucide-react";
import { Button, Popover, PopoverContent, PopoverTrigger, Sheet } from "@/components/ui";
import { useIsMobile } from "@/lib/hooks/use-mobile";

export interface SortOption {
  value: string;
  label: string;
}

interface SortPopoverProps {
  options: SortOption[];
  /** The selected option's value — one of `options[].value`. */
  value?: string;
  onChange: (value: string) => void;
}

/**
 * Generic "Trier" popover for FilterToolbar — same trigger/popover shape as
 * FilterPopover right next to it, but a single flat list instead of grouped
 * chips: sort is one choice, not a set of independent filters, so picking
 * an option applies and closes immediately rather than needing its own
 * Réinitialiser/Appliquer step.
 *
 * Each direction is its own option (e.g. "Nom (A→Z)" / "Nom (Z→A)") rather
 * than a separate asc/desc toggle next to a field picker — fewer moving
 * parts for the handful of sort fields any one list actually needs, and it
 * reads directly rather than requiring a second glance at a toggle state.
 */
export function SortPopover({ options, value, onChange }: SortPopoverProps) {
  const selected = options.find((option) => option.value === value);
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);

  const trigger = (
    <Button variant="secondary" onClick={isMobile ? () => setOpen(true) : undefined}>
      <ArrowUpDown className="h-[18px] w-[18px]" />
      {/* Icon only on a phone. "Trier : Plus récentes" is wider than the
          search field it would sit beside. */}
      <span className="hidden md:inline">
        {selected ? `Trier : ${selected.label}` : "Trier"}
      </span>
    </Button>
  );

  const list = options.map((option) => (
    <button
      key={option.value}
      type="button"
      onClick={() => {
        onChange(option.value);
        setOpen(false);
      }}
      className="flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-body-sm text-foreground hover:bg-background-subtle md:py-2"
    >
      {option.label}
      {option.value === value && <Check className="size-4 text-primary" />}
    </button>
  ));

  // The same bottom sheet the filter panel uses on a phone — a list
  // anchored to a 40px button is the one thing a small screen has no room
  // for, and two panels on the same row behaving differently is worse
  // than either.
  if (isMobile) {
    return (
      <>
        {trigger}
        <Sheet
          open={open}
          onClose={() => setOpen(false)}
          title="Trier"
          className="max-h-[85vh] items-stretch gap-1 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
        >
          {list}
        </Sheet>
      </>
    );
  }

  return (
    <Popover>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent className="w-64 gap-1 p-2">{list}</PopoverContent>
    </Popover>
  );
}
