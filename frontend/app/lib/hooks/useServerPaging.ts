import { useState } from "react";

/**
 * Page number and size for a list the server pages, back to page 1
 * whenever `resetKey` changes (a new search, another filter) — page 4 of
 * the old results is not a page of the new ones.
 *
 * For a list that fetched one batch of 100 and let the table page through
 * it client-side: past 100 rows, the rest were simply never shown.
 */
export function useServerPaging(resetKey: string, initialPageSize = 20) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [lastResetKey, setLastResetKey] = useState(resetKey);

  // Adjusted during render rather than in an effect, so the stale page is
  // never requested.
  if (resetKey !== lastResetKey) {
    setLastResetKey(resetKey);
    setPage(1);
  }

  return {
    page,
    pageSize,
    /** Spread onto DataTable, with `totalCount` from the response meta. */
    tableProps: {
      page,
      pageSize,
      onPageChange: setPage,
      onPageSizeChange: (next: number) => {
        setPageSize(next);
        setPage(1);
      },
    },
  };
}
