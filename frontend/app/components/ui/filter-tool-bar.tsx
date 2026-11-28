import { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { SearchIcon, SliderHorizontalIcon } from "@/assets/svg";
import { Button } from "@/components/ui/button";
import {
  FilterPopover,
  type FilterGroup,
} from "@/features/backoffice/components/FilterPopover";
import { SortPopover, type SortOption } from "@/features/backoffice/components/SortPopover";

interface FilterToolbarProps {
  state?: "default" | "selection";
  searchPlaceholder?: string;
  selectedCount?: number;
  /** What the page believes is being searched — restored from the URL,
   * cleared by "Réinitialiser". The box shows it, but does not take its
   * every keystroke from it: see the draft state in the component. */
  searchValue?: string;
  /** Called after a short pause, not on every keystroke. */
  onSearchChange?: (value: string) => void;
  onFiltersClick?: () => void;
  onDelete?: () => void;
  onExport?: () => void;
  onChangeStatus?: () => void;
  hideFilters?: boolean;
  /** When provided, the Filtres button opens a FilterPopover built from
   * these groups instead of just calling `onFiltersClick`. */
  filterGroups?: FilterGroup[];
  filterValues?: Record<string, string>;
  onApplyFilters?: (values: Record<string, string>) => void;
  /** When provided, a "Trier" popover appears right after Filtres — opt-in
   * per page (a page that has nothing meaningful to sort by just omits
   * this), but the control itself lives here once so every page using
   * this toolbar can adopt it the same way. */
  sortOptions?: SortOption[];
  sortValue?: string;
  onSortChange?: (value: string) => void;
  /**
   * Pass only while the list is not at its defaults — search, filters,
   * sort, tab or page. The button appears exactly when there is something
   * to undo, so its presence is itself the signal that the list is
   * narrowed.
   */
  onReset?: () => void;
}

export function FilterToolbar({
  state = "default",
  searchPlaceholder = "Que recherchez-vous ?",
  selectedCount = 0,
  searchValue,
  onSearchChange,
  onFiltersClick,
  onDelete,
  onExport,
  onChangeStatus,
  filterGroups,
  filterValues = {},
  hideFilters = false,
  onApplyFilters,
  sortOptions,
  sortValue,
  onSortChange,
  onReset,
}: FilterToolbarProps) {
  /**
   * What is being typed, kept here rather than read back from the page.
   *
   * The page keeps the search in the URL, so a controlled box took its
   * value from a navigation: every keystroke re-rendered the list, and a
   * fast typist lost letters, because the value that came back was the
   * one from before the character just typed. The box now answers to the
   * keyboard immediately and tells the page once the typing pauses.
   */
  const [draft, setDraft] = useState(searchValue ?? "");
  /**
   * The last thing this box told the page to search for.
   *
   * The page puts the search in the URL, and the URL comes back as this
   * prop a tick or two later. That echo is not news — but typing does not
   * stop while it travels, so adopting it put the box back to what had
   * been typed before the letters that came after, which is the "it
   * swallows characters" everybody hit. An echo of our own value is
   * therefore ignored; anything else the page sends is a real change.
   *
   * State rather than a ref because it is read while rendering, to decide
   * whether the value arriving is news.
   */
  const [sent, setSent] = useState(searchValue ?? "");

  // Set during render, not in an effect: this is React's own way of
  // adjusting state when a prop changes, and it keeps "Réinitialiser" and
  // the back button emptying the box.
  const [lastFromPage, setLastFromPage] = useState(searchValue ?? "");
  if (searchValue !== undefined && searchValue !== lastFromPage) {
    setLastFromPage(searchValue);
    if (searchValue !== sent) {
      setSent(searchValue);
      setDraft(searchValue);
    }
  }

  const debounce = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(debounce.current), []);

  function handleType(value: string) {
    setDraft(value);
    window.clearTimeout(debounce.current);
    // Long enough to finish a word without the list moving underneath.
    debounce.current = window.setTimeout(() => {
      setSent(value);
      onSearchChange?.(value);
    }, 700);
  }

  if (state === "selection") {
    return (
      <div className="flex flex-wrap items-center gap-2 rounded-[14px] border border-navy-300 bg-navy-50 px-3 py-3 md:flex-nowrap md:gap-3">
        <span className="text-overline text-navy-800">
          {selectedCount} sélectionnés
        </span>

        <div className="flex-1" />

        <Button variant="ghost" onClick={onDelete}>
          Supprimer
        </Button>

        <Button variant="secondary" onClick={onExport}>
          Exporter
        </Button>

        <Button
          variant="primary"
          onClick={onChangeStatus}
          className="shadow-[0_2px_8px_rgba(13,40,83,0.22)]"
        >
          Modifier le statut
        </Button>
      </div>
    );
  }

  return (
    // One row at every width, as the mobile designs have it: the search
    // field takes the room and the controls beside it shed their labels
    // rather than their place. Stacking them put the thing you look at
    // and the thing you press on separate lines for no gain.
    <div className="flex items-center gap-2 md:gap-3">
      <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-full border border-border bg-background py-0 pl-3 pr-1">
        <SearchIcon
          className="h-5 w-5 shrink-0 text-foreground-secondary"
          strokeWidth={1.75}
        />
        <input
          type="text"
          placeholder={searchPlaceholder}
          {...(searchValue !== undefined ? { value: draft } : {})}
          onChange={(event) => handleType(event.target.value)}
          className="h-11 min-w-0 flex-1 bg-transparent text-body text-foreground placeholder:text-foreground-secondary outline-none md:h-12"
        />
      </div>

      {filterGroups && filterGroups.length > 0 ? (
        <FilterPopover
          groups={filterGroups}
          values={filterValues}
          onApply={onApplyFilters ?? (() => {})}
        />
      ) : hideFilters ? null : (
        <Button variant="secondary" onClick={onFiltersClick}>
          <SliderHorizontalIcon className="h-[18px] w-[18px]" />
          {/* Icon only on a phone: the slider glyph is the same one the
              designs use there, and the word costs a third of the row. */}
          <span className="hidden md:inline">Filtres</span>
        </Button>
      )}

      {sortOptions && sortOptions.length > 0 && (
        <SortPopover options={sortOptions} value={sortValue} onChange={onSortChange ?? (() => {})} />
      )}

      {onReset && (
        <Button variant="ghost" onClick={onReset}>
          <RotateCcw className="size-4" />
          <span className="hidden md:inline">Réinitialiser</span>
        </Button>
      )}
    </div>
  );
}
