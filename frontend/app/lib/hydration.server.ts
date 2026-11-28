import { dehydrate, QueryClient, type QueryKey } from "@tanstack/react-query";

/**
 * Loader data in a form React Query picks up.
 *
 * Each entry is stored under the key the page's own hook uses, so during
 * the server render the hook finds its data already there and the page
 * renders complete instead of as a skeleton. The same state hydrates the
 * browser's cache, so nothing is fetched twice.
 *
 * Entries without data are skipped: that hook simply fetches in the
 * browser, exactly as before.
 */
export function dehydrateEntries(entries: [QueryKey, unknown][]) {
  const client = new QueryClient();

  for (const [key, value] of entries) {
    if (value !== null && value !== undefined) client.setQueryData(key, value);
  }

  return dehydrate(client);
}
