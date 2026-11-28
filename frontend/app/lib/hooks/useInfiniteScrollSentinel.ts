import { useEffect, useRef } from "react";

interface UseInfiniteScrollSentinelOptions {
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  onLoadMore?: () => void;
  /** How far before the sentinel enters the viewport to trigger the next
   * fetch — gives the network a head start so scrolling doesn't stall. */
  rootMargin?: string;
}

/**
 * Attach the returned ref to an empty div at the end of a list — once it
 * scrolls into view, `onLoadMore` fires (as long as there's a next page and
 * nothing is already in flight). Shared by DataTable's infinite mode and
 * card-grid lists like the Rôles page.
 */
export function useInfiniteScrollSentinel({
  hasNextPage = false,
  isFetchingNextPage = false,
  onLoadMore,
  rootMargin = "200px",
}: UseInfiniteScrollSentinelOptions) {
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!onLoadMore) return;
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && hasNextPage && !isFetchingNextPage) {
          onLoadMore();
        }
      },
      { rootMargin },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [onLoadMore, hasNextPage, isFetchingNextPage, rootMargin]);

  return sentinelRef;
}
