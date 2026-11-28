import { useEffect, useState, useMemo, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Checkbox, Pagination, Spinner, type CheckedState } from "@/components/ui";
import { useInfiniteScrollSentinel } from "@/lib/hooks/useInfiniteScrollSentinel";

// ─── Column definition ───────────────────────────────────────

export interface Column<T> {
  key: string;
  header: string;
  width?: string;
  sortable?: boolean;
  render: (row: T) => ReactNode;
  /**
   * Whether this column appears on a phone, where the row is a card and
   * not a table row: the first column is the card's identity and takes
   * the left, and the columns marked here sit right-aligned beside it.
   *
   * A row can carry two of those and stay one line tall, which is what
   * the mobile designs show — the money and the state. Rendering all of
   * them instead made every row five lines deep and fitted two to a
   * screen. When no column in a set declares this, the two after the
   * identity are used, which keeps the row compact without the table
   * having to say anything.
   */
  mobile?: boolean;
}

// ─── Props ───────────────────────────────────────────────────

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  getRowId: (row: T) => string;
  pageSize?: number;
  selectable?: boolean;
  onSelectionChange?: (selectedIds: Set<string>) => void;
  actions?: (row: T) => ReactNode;
  className?: string;
  onRowClick?: (row: T) => void;
  /**
   * "pages" (default) paginates `data` client-side with page-number
   * controls — unchanged behavior for every existing table.
   * "infinite" renders all of `data` and loads more by scrolling: the
   * caller owns fetching (e.g. via `useInfiniteQuery`) and passes the
   * accumulated rows plus `hasNextPage`/`isFetchingNextPage`/`onLoadMore`.
   */
  pagination?: "pages" | "infinite";
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  onLoadMore?: () => void;
  /** Total row count on the server, for the "X sur Y" footer in infinite
   * mode — falls back to `data.length` (i.e. "all loaded") when omitted. */
  totalCount?: number;
  /** Extra classes for a specific row — e.g. highlighting "this is your
   * own session" in the Sessions table. Merged alongside the row's own
   * selected/hover state, doesn't replace it. */
  rowClassName?: (row: T) => string | undefined;
  /**
   * Server-driven paging. `data` is the page the server returned, so it
   * is rendered as-is and `totalCount` carries the real total — client
   * paging can only count and slice what was fetched, which is one page.
   */
  page?: number;
  onPageChange?: (page: number) => void;
  /** Enables the rows-per-page control. */
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  /** Where a row leads. Given one, a middle click or ctrl/cmd click opens
   * it in a new tab, the way a link does. */
  rowHref?: (row: T) => string | undefined;
}

/**
 * Six rows was the old default and it suited nothing: a table of six
 * with a pager under it reads as a widget rather than as a list, and
 * every page that did not think to override it got that. Twenty fills
 * a screen without needing a scroll to reach the pager.
 */
const DEFAULT_PAGE_SIZE = 20;

// ─── Component ───────────────────────────────────────────────

export function DataTable<T>({
  columns,
  data,
  getRowId,
  pageSize,
  selectable = true,
  onSelectionChange,
  actions,
  className,
  onRowClick,
  pagination = "pages",
  hasNextPage = false,
  isFetchingNextPage = false,
  onLoadMore,
  totalCount,
  rowClassName,
  page,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50, 100],
  rowHref,
}: DataTableProps<T>) {
  const isInfinite = pagination === "infinite";
  // The caller owns the page number whenever it fetches per page.
  const isServerPaged = !isInfinite && typeof onPageChange === "function";
  const [internalPage, setInternalPage] = useState(1);
  const currentPage = isServerPaged ? (page ?? 1) : internalPage;
  const setCurrentPage = (next: number) => {
    if (isServerPaged) onPageChange?.(next);
    else setInternalPage(next);
  };
  /**
   * "Par page" works on every table, not only the ones that fetch per
   * page. A page that owns the size passes it down and hears about
   * changes; one that does not gets the same control over its own
   * client-side slicing, instead of being stuck on whatever default it
   * never chose.
   */
  const [internalPageSize, setInternalPageSize] = useState(
    pageSize ?? DEFAULT_PAGE_SIZE,
  );
  const effectivePageSize = pageSize ?? internalPageSize;

  const changePageSize = (next: number) => {
    if (onPageSizeChange) onPageSizeChange(next);
    else setInternalPageSize(next);
    // Page 4 of 20 does not exist at 100 per page; every size change
    // starts again from the top.
    setCurrentPage(1);
  };

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  // Page numbers over rows an infinite query is still accumulating: the
  // caller has only fetched the first page or two, so the real total and
  // the missing pages come from the server. Without this the table paged
  // through those first rows and called it everything.
  const loadsOnDemand = !isInfinite && !isServerPaged && typeof onLoadMore === "function";

  // Server paging knows the real total; client paging only ever sees the
  // rows it was handed, unless more can still be loaded.
  const totalRows = isServerPaged
    ? (totalCount ?? data.length)
    : loadsOnDemand && hasNextPage && totalCount !== undefined
      ? Math.max(totalCount, data.length)
      : data.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / effectivePageSize));

  // The page on screen reaches past what was loaded: fetch the next batch.
  // Re-runs as rows arrive, until the page is full or nothing is left.
  const needsMoreRows = currentPage * effectivePageSize > data.length;
  useEffect(() => {
    if (loadsOnDemand && needsMoreRows && hasNextPage && !isFetchingNextPage) {
      onLoadMore?.();
    }
  }, [loadsOnDemand, needsMoreRows, hasNextPage, isFetchingNextPage, onLoadMore, data.length]);

  const paginatedData = useMemo(() => {
    if (isInfinite || isServerPaged) return data;
    const start = (currentPage - 1) * effectivePageSize;
    return data.slice(start, start + effectivePageSize);
  }, [data, currentPage, effectivePageSize, isInfinite, isServerPaged]);

  const startIndex = isInfinite
    ? 1
    : totalRows === 0
      ? 0
      : (currentPage - 1) * effectivePageSize + 1;
  const endIndex = isInfinite
    ? data.length
    : isServerPaged
      ? (currentPage - 1) * effectivePageSize + data.length
      : Math.min(currentPage * effectivePageSize, data.length);

  // Infinite mode: observe a sentinel row and fetch the next page once it
  // scrolls into view.
  const sentinelRef = useInfiniteScrollSentinel({
    hasNextPage: isInfinite && hasNextPage,
    isFetchingNextPage,
    onLoadMore: isInfinite ? onLoadMore : undefined,
  });

  function updateSelection(next: Set<string>) {
    setSelectedIds(next);
    onSelectionChange?.(next);
  }

  const allPageSelected =
    paginatedData.length > 0 &&
    paginatedData.every((row) => selectedIds.has(getRowId(row)));

  const somePageSelected =
    paginatedData.some((row) => selectedIds.has(getRowId(row))) &&
    !allPageSelected;

  function handleHeaderCheck(checked: CheckedState) {
    const next = new Set(selectedIds);
    if (checked === true) {
      paginatedData.forEach((row) => next.add(getRowId(row)));
    } else {
      paginatedData.forEach((row) => next.delete(getRowId(row)));
    }
    updateSelection(next);
  }

  function handleRowCheck(id: string, checked: CheckedState) {
    const next = new Set(selectedIds);
    if (checked === true) next.add(id);
    else next.delete(id);
    updateSelection(next);
  }

  function handleSort(key: string) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  // What the card shows on its right. An explicit set when the table
  // declares one, otherwise the two after the identity — enough to stay
  // one line tall, which is the whole point of the card.
  const declared = columns.filter((col) => col.mobile);
  const mobileColumns = declared.length ? declared : columns.slice(1, 3);

  return (
    <div
      className={cn(
        "w-full min-w-0 max-md:flex max-md:flex-col max-md:gap-2 md:overflow-x-auto md:rounded-xl md:border md:border-border md:bg-white",
        className,
      )}
    >
      {/* Header. Hidden on a phone, where the rows below stack and each
          cell carries its own label instead — a header row only works
          while the cells under it stay in columns. */}
      <div className="hidden min-w-0 items-center border-b border-border px-5 py-3.5 md:flex">
        {selectable && (
          <div className="mr-4 shrink-0">
            <Checkbox
              checked={
                allPageSelected
                  ? true
                  : somePageSelected
                    ? "indeterminate"
                    : false
              }
              onCheckedChange={handleHeaderCheck}
            />
          </div>
        )}

        <div className="flex min-w-0 flex-1 items-center">
          {/* Column percentage widths are relative to THIS wrapper, not the
           * outer row — so the fixed-width actions slot below is carved out
           * of the 100% up front instead of being added on top of it (which
           * used to push every row 56px past the container, forcing a
           * permanent horizontal scrollbar). */}
          <div className="flex min-w-0 flex-1 items-center">
            {columns.map((col) => (
              <div
                key={col.key}
                style={{ width: col.width }}
                className={cn(
                  "min-w-0 overflow-hidden text-caption font-sans uppercase tracking-wide text-foreground-muted",
                  // A column that states no width takes the room the
                  // others leave. Fixed (shrink-0) with no width it was
                  // only as wide as its own text, so its header and its
                  // cells ran straight into the next column's.
                  col.width ? "shrink-0" : "flex-1",
                  col.sortable &&
                    "cursor-pointer select-none hover:text-foreground-secondary",
                )}
                onClick={() => col.sortable && handleSort(col.key)}
              >
                {col.header}
                {col.sortable && sortKey === col.key && (
                  <span className="ml-1">{sortDir === "asc" ? "▴" : "▾"}</span>
                )}
              </div>
            ))}
          </div>
          {actions && <div className="w-14 shrink-0" />}
        </div>
      </div>

      {/* Rows */}
      {paginatedData.map((row) => {
        const id = getRowId(row);
        const isSelected = selectedIds.has(id);
        const href = rowHref?.(row);
        // A row is not a link element, so the browser does none of this
        // for us: opening in a new tab has to be wired by hand.
        const openInNewTab = () => {
          if (href) window.open(href, "_blank", "noopener,noreferrer");
        };

        return (
          <div
            key={id}
            role={onRowClick ? "button" : undefined}
            tabIndex={onRowClick ? 0 : undefined}
            className={cn(
              // A card on a phone and a table row from `md` up. The
              // mobile designs separate rows into their own rounded
              // cards rather than dividing them with rules; `relative`
              // is what lets the actions slot pin to the card's corner
              // once the cells below it stack.
              "relative flex min-w-0 items-center transition-colors",
              "max-md:rounded-xl max-md:border max-md:border-border-subtle max-md:bg-white max-md:px-3 max-md:py-2.5",
              "md:border-b md:border-border md:px-5 md:py-4",
              isSelected && "bg-navy-50",
              onRowClick &&
                "cursor-pointer hover:bg-background-subtle focus:outline-none",
              rowClassName?.(row),
            )}
            onClick={(e) => {
              // Ctrl/cmd click means "new tab" everywhere else, so it does
              // here too rather than navigating this one away.
              if (href && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                openInNewTab();
                return;
              }
              onRowClick?.(row);
            }}
            onAuxClick={(e) => {
              // Button 1 is the middle click (the wheel).
              if (e.button !== 1 || !href) return;
              e.preventDefault();
              openInNewTab();
            }}
            onKeyDown={(e) => {
              if (!onRowClick) return;
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onRowClick(row);
              }
            }}
          >
            {selectable && (
              <div
                className="mr-2.5 shrink-0 md:mr-4"
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
              >
                <Checkbox
                  checked={isSelected}
                  onCheckedChange={(c) => handleRowCheck(id, c)}
                />
              </div>
            )}

            <div className="flex min-w-0 flex-1 items-center gap-3 md:gap-0">
              {/* The first column is the row's identity and takes the
                  room; the rest stack to its right, right-aligned. That
                  is the shape the mobile designs use for every list — a
                  reference and its line of detail on the left, the figure
                  and its status on the right — and it fits six rows on a
                  screen where a stack of labelled lines fits two. */}
              <div className="flex min-w-0 flex-1 items-center gap-3 max-md:justify-between md:gap-0">
                {columns.map((col, index) => (
                  <div
                    key={col.key}
                    style={{ width: col.width }}
                    // overflow-hidden, not just min-w-0: min-w-0 only lets
                    // this flex item shrink below its content's intrinsic
                    // width, it doesn't clip anything. Without this, a
                    // column whose render() forgets its own truncate (a
                    // long category code, e.g.) doesn't get cut off at the
                    // column boundary — it visually bleeds into the next
                    // column's text instead. Safe for multi-element cells
                    // (badges, pills) too, unlike a blanket `truncate`
                    // here would be: it only clips, doesn't force
                    // single-line/ellipsis on children that aren't plain
                    // text.
                    className={cn(
                      "min-w-0 overflow-hidden",
                      col.width ? "shrink-0" : "flex-1",
                      // The inline width above cannot be outranked by a
                      // class, hence the `!`. On a phone the identity
                      // column takes the room and the others give it up.
                      index === 0
                        ? "max-md:w-auto! max-md:flex-1"
                        : "max-md:w-auto! max-md:hidden",
                    )}
                  >
                    {col.render(row)}
                  </div>
                ))}

                {/* The mobile columns, right-aligned beside the identity.
                    Rendered separately rather than reordered so the
                    desktop row above keeps its columns exactly as they
                    were. */}
                {mobileColumns.length > 0 && (
                  <div className="flex shrink-0 flex-col items-end gap-0.5 text-right md:hidden">
                    {mobileColumns.map((col) => (
                      <div key={col.key} className="max-w-[42vw] overflow-hidden">
                        {col.render(row)}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {actions && (
                <div
                  className="flex w-14 shrink-0 justify-end max-md:w-8"
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                >
                  {actions(row)}
                </div>
              )}
            </div>
          </div>
        );
      })}

      {isInfinite ? (
        <>
          {/* Sentinel — invisible, just triggers the next fetch when it
           * scrolls into view. Kept even after the last page so the
           * observer has something to disconnect from cleanly. */}
          <div ref={sentinelRef} aria-hidden="true" className="h-px" />

          {isFetchingNextPage && (
            <div className="flex justify-center py-4 md:border-t md:border-border">
              <Spinner size="sm" />
            </div>
          )}

          <div className="flex min-w-0 items-center justify-center px-5 py-4 md:border-t md:border-border">
            <span className="text-caption text-foreground-muted">
              {data.length} sur {totalCount ?? data.length}
              {!hasNextPage && data.length > 0 && " · tout est chargé"}
            </span>
          </div>
        </>
      ) : (
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="text-caption text-foreground-muted">
              {startIndex} à {endIndex} sur {totalRows}
            </span>
            <label className="flex items-center gap-2 text-caption text-foreground-muted">
              Par page
              <select
                value={effectivePageSize}
                onChange={(event) => changePageSize(Number(event.target.value))}
                className="rounded-lg border border-border bg-white px-2 py-1 text-caption text-foreground outline-none focus:border-accent"
              >
                {pageSizeOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </div>
      )}
    </div>
  );
}
