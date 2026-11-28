import { api } from "@/lib/axios";

interface Envelope<T> {
  data: T;
  server_meta: { success: boolean; statusCode: number; timestamp: string };
}

export interface PageMeta {
  itemsPerPage: number;
  totalItems: number;
  currentPage: number;
  totalPages: number;
}

export interface Page<T> {
  data: T[];
  meta: PageMeta;
}

const unwrap = <T>(promise: Promise<{ data: Envelope<T> }>) =>
  promise.then((response) => response.data.data);

// Matches backend ENTITES_TYPES (platform/files/types/files.types.ts) —
// only the subset MediaService.getMediaFiles actually returns
// (MEDIA_ENTITY_TYPES), i.e. what the Médiathèque can show.
export type MediaEntityType =
  | "home_banner"
  | "banner"
  | "product"
  | "brand"
  | "offer"
  | "category"
  // The square vignette a category shows on the home page, as opposed to
  // "category" above, which is its page banner. Two slots, two shapes —
  // see CategoryImageSlot in features/categories/api.
  | "category_thumbnail"
  | "campaign"
  | "page"
  | "blog_post"
  // Standalone Médiathèque uploads not (yet) tied to a specific record —
  // see FilesController.uploadFiles. The only entity_type deletable
  // directly from the Médiathèque (see mediaApi.remove).
  | "content";

export interface MediaFile {
  id: number;
  file_name: string;
  entity_type: MediaEntityType;
  entity_id: string | null;
  original_name: string;
  path: string;
  content_type: string;
  is_public: boolean;
  size_bytes: number;
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface ListParams {
  page?: number;
  limit?: number;
  search?: string;
}

export const mediaApi = {
  // "Médiathèque" folders are just entity_type filtered client-side — the
  // backend has no separate folder concept, see MediaService.getMediaFiles.
  list: (params?: ListParams & { entityType?: MediaEntityType }) =>
    unwrap<Page<MediaFile>>(
      api.get("/media", {
        params: {
          page: params?.page,
          limit: params?.limit,
          search: params?.search,
          "filter.entity_type": params?.entityType,
        },
      }),
    ),

  entityTypes: () => unwrap<MediaEntityType[]>(api.get("/media/entity-types")),

  /**
   * How many files each folder really holds.
   *
   * Counted in the database rather than derived from a page of results:
   * the grid pages 30 at a time now, and before that it fetched a flat
   * 100, so any figure computed from the loaded rows was really "how many
   * of the first N" and understated every folder past that.
   */
  counts: () =>
    unwrap<{ all: number; by_type: Record<MediaEntityType, number> }>(
      api.get("/media/counts"),
    ),

  // Batch id -> displayable URL, same two-step list-then-resolve pattern
  // used for product/brand/category images elsewhere in this app.
  getUrls: (ids: number[]) =>
    unwrap<{ id: number; url: string }[]>(
      api.post("/media/urls", { file_ids: ids }),
    ),

  // Standalone upload not tied to a specific product/blog/page yet — used
  // by MediaPickerModal's "Téléverser" tab (Tiptap image insert, mega-menu
  // featured image…). Tagged server-side as entity_type "content" (see
  // FilesController.uploadFiles) so it's still listable in Médiathèque.
  upload: (files: File[]) => {
    const formData = new FormData();
    files.forEach((file) => formData.append("files", file));
    return unwrap<{ id: number; url: string }[]>(
      api.post("/files/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      }),
    );
  },

  /**
   * The selected files as one download: a single id comes back as that
   * file, several as a zip. Both decided server-side (see
   * MediaController.downloadMediaFiles).
   *
   * `responseType: "blob"` and not the usual `unwrap`, because the body
   * is bytes rather than the JSON envelope every other call returns —
   * left as JSON, axios would parse binary as text and corrupt it.
   */
  download: (ids: number[]) =>
    api
      .post<Blob>(
        "/media/download",
        { file_ids: ids },
        { responseType: "blob" },
      )
      .then((response) => ({
        blob: response.data,
        // The server names the file — the original upload name for one,
        // "mediatheque.zip" for several. Parsed from the header rather
        // than rebuilt here so the two cannot disagree.
        filename: filenameFromDisposition(
          response.headers["content-disposition"],
        ),
      })),

  // Only succeeds server-side for entity_type "content" files — anything
  // owned by a product/brand/banner/page/blog post is rejected (see
  // MediaService.deleteMediaFile).
  remove: (id: number) => unwrap<void>(api.delete(`/media/${id}`)),
};

/**
 * The filename out of a Content-Disposition header.
 *
 * Prefers RFC 6266's `filename*`, which carries the real UTF-8 name
 * percent-encoded; the plain `filename` beside it is an ASCII-stripped
 * fallback ("cafe_.png" for "café.png"), so reading that one first would
 * throw away the accents the server went out of its way to preserve.
 */
function filenameFromDisposition(header: unknown): string | undefined {
  if (typeof header !== "string") return undefined;

  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (encoded) {
    try {
      return decodeURIComponent(encoded[1]);
    } catch {
      // A malformed percent-sequence must not cost the download — fall
      // through to the ASCII form below.
    }
  }

  return /filename="([^"]*)"/i.exec(header)?.[1] || undefined;
}
