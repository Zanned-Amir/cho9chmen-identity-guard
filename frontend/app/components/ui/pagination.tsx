// components/ui/Pagination.tsx
import { Link } from "react-router";
import { ArrowDownIcon } from "@/assets/svg";
import { cn } from "@/lib/utils";

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange?: (page: number) => void;
  className?: string;
  /**
   * The URL each page number points at. Given it, the bar renders links
   * rather than buttons.
   *
   * A crawler does not press buttons, so a catalogue paginated with them
   * ends at page one: of 544 products only 331 could be reached by
   * following links at all, and the rest existed for Google as a sitemap
   * entry and nothing else. The click still navigates through the router
   * — the href is what makes the rest of the catalogue exist for anything
   * that only reads HTML.
   *
   * Opt-in, because a listing whose state is not in the URL (the
   * backoffice tables) has no honest href to give.
   */
  pageHref?: (page: number) => string;
}

/**
 * How many page slots the bar holds, ellipses included. Fixed, so the bar
 * keeps the same width from page 1 to page 40 instead of growing as you move
 * inward, which is what pushed it off the side of a phone screen.
 *
 * Seven at both sizes, not five on a phone: five leaves room for the first
 * page, the last and the current one only, so from page 3 onwards there is
 * no neighbouring number left to tap and the arrows are the only way
 * through. The phone pays for the two extra slots in item size below.
 */
const MOBILE_SLOTS = 7;
const DESKTOP_SLOTS = 7;

/** `compact` sizes an item for one breakpoint's set of pages; the arrows sit
 * outside those sets and shrink with the viewport instead.
 *
 * 32px on a phone is what makes seven slots plus two arrows fit across a
 * 360px screen (9 x 32 + 8 x 4 = 320), and it is still above the 24px
 * minimum for a tap target sized by its own ring of whitespace. */
function itemSize(compact?: boolean) {
  if (compact === undefined) return "h-8 w-8 sm:h-10 sm:w-10";
  return compact ? "h-8 w-8 text-xs" : "h-10 w-10";
}

function PaginationItem({
  children,
  active = false,
  disabled = false,
  compact,
  onClick,
  href,
}: {
  children: React.ReactNode;
  active?: boolean;
  disabled?: boolean;
  compact?: boolean;
  onClick?: () => void;
  href?: string;
}) {
  const className = cn(
    "flex shrink-0 items-center justify-center rounded-full text-sm font-sans transition-colors",
    itemSize(compact),
    active
      ? "bg-primary text-white"
      : "border border-border bg-white text-foreground-secondary hover:bg-background-subtle",
    disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer",
  );

  // A real link when the page has a URL, so the sequence can be followed
  // by something that does not run JavaScript. The click is still handled
  // here rather than by the browser, so navigation stays in the router.
  if (href && !disabled) {
    return (
      <Link
        to={href}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey) return;
          onClick?.();
        }}
        className={className}
        aria-current={active ? "page" : undefined}
      >
        {children}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full text-sm font-sans transition-colors",
        itemSize(compact),
        active
          ? "bg-primary text-white"
          : "border border-border bg-white text-foreground-secondary hover:bg-background-subtle",
        disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer",
      )}
      aria-current={active ? "page" : undefined}
    >
      {children}
    </button>
  );
}

/** The gap in the sequence. A span, not a button: there is nothing to click,
 * and as a button it was reachable by keyboard and announced as an action. */
function PaginationEllipsis({ compact }: { compact?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center text-sm text-foreground-muted",
        itemSize(compact),
      )}
    >
      …
    </span>
  );
}

/**
 * Always `slots` entries once there are more pages than slots, so the bar's
 * width never changes: first page, last page, and a window around the current
 * one, with ellipses filling whichever side is skipped.
 */
function getPages(
  currentPage: number,
  totalPages: number,
  slots: number,
): (number | "ellipsis")[] {
  if (totalPages <= slots)
    return Array.from({ length: totalPages }, (_, i) => i + 1);

  const edge = slots - 2; // page numbers shown when the window sits at an end
  const nearStart = currentPage <= edge - 1;
  const nearEnd = currentPage >= totalPages - (edge - 2);

  if (nearStart)
    return [
      ...Array.from({ length: edge }, (_, i) => i + 1),
      "ellipsis",
      totalPages,
    ];

  if (nearEnd)
    return [
      1,
      "ellipsis",
      ...Array.from({ length: edge }, (_, i) => totalPages - edge + 1 + i),
    ];

  const middle = slots - 4; // both ellipses and both edges are spoken for
  const half = Math.floor(middle / 2);
  return [
    1,
    "ellipsis",
    ...Array.from({ length: middle }, (_, i) => currentPage - half + i),
    "ellipsis",
    totalPages,
  ];
}

export function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  className,
  pageHref,
}: PaginationProps) {
  const renderPages = (slots: number, compact: boolean) =>
    getPages(currentPage, totalPages, slots).map((page, i) =>
      page === "ellipsis" ? (
        <PaginationEllipsis key={`ellipsis-${i}`} compact={compact} />
      ) : (
        <PaginationItem
          key={page}
          active={page === currentPage}
          compact={compact}
          href={pageHref?.(page)}
          onClick={() => onPageChange?.(page)}
        >
          {page}
        </PaginationItem>
      ),
    );

  return (
    <nav
      aria-label="Pagination"
      className={cn(
        // scroll-row is the floor under the arithmetic above: on a screen
        // narrower than 360px the bar swipes sideways instead of pushing
        // the page out, and no scrollbar is drawn across it.
        "scroll-row inline-flex max-w-full items-center justify-center gap-1 sm:gap-2",
        className,
      )}
    >
      <PaginationItem
        disabled={currentPage <= 1}
        href={currentPage > 1 ? pageHref?.(currentPage - 1) : undefined}
        onClick={() => onPageChange?.(currentPage - 1)}
      >
        <ArrowDownIcon className="h-4 w-4 rotate-90" />
      </PaginationItem>

      {/* Two sets rather than a JS breakpoint: this bar is server-rendered on
          the storefront, and a width read on the client would hydrate into a
          different set of buttons than the HTML shipped with. */}
      <span className="flex items-center gap-1 sm:hidden">
        {renderPages(MOBILE_SLOTS, true)}
      </span>
      <span className="hidden items-center gap-2 sm:flex">
        {renderPages(DESKTOP_SLOTS, false)}
      </span>

      <PaginationItem
        disabled={currentPage >= totalPages}
        href={currentPage < totalPages ? pageHref?.(currentPage + 1) : undefined}
        onClick={() => onPageChange?.(currentPage + 1)}
      >
        <ArrowDownIcon className="h-4 w-4 -rotate-90" />
      </PaginationItem>
    </nav>
  );
}
