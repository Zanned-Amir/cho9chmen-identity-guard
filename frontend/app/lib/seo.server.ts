const API_URL = import.meta.env.VITE_API_URL;

/**
 * Fetches just enough of a public record for `meta()` to describe the page.
 *
 * Why a loader at all, when the components already fetch with React Query:
 * `meta()` runs during SSR and only sees loader data. A crawler — and every
 * social scraper, which never runs JavaScript — receives the server's HTML
 * and nothing else, so a title set from a component effect does not exist
 * as far as they are concerned. This is the only way the tags are real.
 *
 * Deliberately thin: it does not replace the component's own query, it
 * runs alongside it. React Query still owns the interactive data; this
 * exists so the <head> is right in the first response.
 *
 * Never throws. A page whose SEO fetch failed should still render — the
 * component's own query will report the real error — so this resolves to
 * null and the caller falls back to generic tags.
 */
export async function fetchForMeta<T>(path: string): Promise<T | null> {
  return (await fetchPublicRecord<T>(path)).data;
}

export interface PublicRecord<T> {
  data: T | null;
  /** True only when the API itself answered 404. A timeout or a 5xx is not
   * evidence the record is gone, so it must never become a 404 page: that
   * would tell search engines to drop real pages during an outage. */
  notFound: boolean;
}

/** Same fetch as fetchForMeta, keeping the one distinction a loader needs
 * to set an honest status code. */
export async function fetchPublicRecord<T>(
  path: string,
): Promise<PublicRecord<T>> {
  if (!API_URL) return { data: null, notFound: false };

  try {
    const response = await fetch(`${API_URL}${path}`, {
      headers: { Accept: "application/json" },
      // A crawler waiting on a slow API still needs a page. Better generic
      // tags quickly than a perfect <head> after a timeout.
      signal: AbortSignal.timeout(4000),
    });

    if (response.status === 404) return { data: null, notFound: true };
    if (!response.ok) return { data: null, notFound: false };

    const body = (await response.json()) as { data?: T };
    return { data: body?.data ?? null, notFound: false };
  } catch {
    return { data: null, notFound: false };
  }
}

/** POST counterpart of fetchPublicRecord, for the public batch lookups
 * (image URLs by id). */
export async function postPublicRecord<T>(
  path: string,
  body: unknown,
): Promise<T | null> {
  if (!API_URL) return null;

  try {
    const response = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(4000),
    });

    if (!response.ok) return null;

    const json = (await response.json()) as { data?: T };
    return json?.data ?? null;
  } catch {
    return null;
  }
}

/** Every item of a paginated public list, 100 per request. Null if any
 * page fails, so a caller never mistakes a partial list for the whole. */
export async function fetchAllPublicPages<T>(path: string): Promise<T[] | null> {
  const separator = path.includes("?") ? "&" : "?";
  const items: T[] = [];

  for (let page = 1; page <= 100; page++) {
    const result = await fetchPublicRecord<{
      data?: T[];
      meta?: { totalPages?: number };
    }>(`${path}${separator}limit=100&page=${page}`);

    if (!result.data) return null;

    items.push(...(result.data.data ?? []));
    if (page >= (result.data.meta?.totalPages ?? 1)) break;
  }

  return items;
}
