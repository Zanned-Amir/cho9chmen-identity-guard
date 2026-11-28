import {
  useInfiniteQuery,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { mediaApi, type ListParams, type MediaEntityType, type Page } from "./api";

export const MEDIA_KEY = ["media"];

/** Files fetched per scroll step. Small enough that the first screen
 * arrives quickly, large enough that a fast scroll is not a stutter of
 * requests — the same size the other infinite lists here use. */
export const MEDIA_PAGE_SIZE = 30;

export function useMediaFiles(
  params?: ListParams & { entityType?: MediaEntityType },
) {
  return useQuery({
    queryKey: [...MEDIA_KEY, "list", params],
    queryFn: () => mediaApi.list(params),
  });
}

/**
 * The library, a page at a time.
 *
 * Replaces a flat `limit: 100` fetch, which was not a page size but a
 * ceiling: the server caps this endpoint at 100 (mediaPaginationConfig's
 * maxLimit), so file 101 onwards was unreachable from this page no matter
 * how much the library grew.
 */
export function useMediaFilesInfinite(
  params?: Omit<ListParams, "page" | "limit"> & { entityType?: MediaEntityType },
) {
  return useInfiniteQuery({
    queryKey: [...MEDIA_KEY, "list", "infinite", params],
    queryFn: ({ pageParam }) =>
      mediaApi.list({ ...params, page: pageParam, limit: MEDIA_PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: (lastPage: Page<unknown>) =>
      lastPage.meta.currentPage < lastPage.meta.totalPages
        ? lastPage.meta.currentPage + 1
        : undefined,
  });
}

/** Folder totals from the database — see mediaApi.counts. */
export function useMediaCounts() {
  return useQuery({
    queryKey: [...MEDIA_KEY, "counts"],
    queryFn: mediaApi.counts,
  });
}

export function useMediaEntityTypes() {
  return useQuery({
    queryKey: [...MEDIA_KEY, "entity-types"],
    queryFn: mediaApi.entityTypes,
  });
}

// One request for every thumbnail on a page (grid or picker), instead of
// one per file — same pattern as useBrandImages/useCategoriesImages.
export function useMediaUrls(ids: number[]) {
  return useQuery({
    queryKey: [...MEDIA_KEY, "urls", ids],
    queryFn: () => mediaApi.getUrls(ids),
    enabled: ids.length > 0,
  });
}

/** One URL request per loaded page: a new page fetches only its own URLs and
 * the pages above keep theirs, instead of the whole grid going blank. */
export function useMediaUrlsByPage(pages: number[][]) {
  return useQueries({
    queries: pages.map((ids) => ({
      queryKey: [...MEDIA_KEY, "urls", ids],
      queryFn: () => mediaApi.getUrls(ids),
      enabled: ids.length > 0,
    })),
    combine: (results) =>
      new Map(results.flatMap((result) => result.data ?? []).map((u) => [u.id, u.url])),
  });
}

export function useUploadMedia() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (files: File[]) => mediaApi.upload(files),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: MEDIA_KEY }),
  });
}

/**
 * Downloads a selection and hands it to the browser to save.
 *
 * The save itself happens here rather than in the page because it is the
 * fiddly part: a blob URL, a synthetic anchor, and — the bit that is easy
 * to miss — revoking the URL afterwards. Left unrevoked, every download
 * pins its whole file in memory until the tab closes, which for a
 * hundred-image zip is exactly when it matters.
 */
export function useDownloadMediaFiles() {
  return useMutation({
    mutationFn: (ids: number[]) => mediaApi.download(ids),
    onSuccess: ({ blob, filename }) => {
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename ?? "mediatheque.zip";
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    },
  });
}

export function useDeleteMediaFile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => mediaApi.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: MEDIA_KEY }),
  });
}
