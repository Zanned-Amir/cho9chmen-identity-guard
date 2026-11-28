const S3_CLIENT = 's3-client';
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const MAX_FILES_COUNT = 10;
const S3_PRESIGNED_URL_EXPIRATION = 900; // 15 minutes in seconds
// Longest edge a generated thumbnail is allowed to be — covers a grid card
// at up to ~240 CSS px on a 2x (retina) screen. Uploads routinely came in
// well past this (preprod's own product photos average ~2.2MB, some over
// 4MB) and were being served at that full size for a listing thumbnail
// too, which is most of why images felt slow to appear.
const THUMBNAIL_MAX_EDGE_PX = 480;
const THUMBNAIL_WEBP_QUALITY = 75;

/** Quality for the full-size WebP an uploaded image is converted to.
 * Higher than the thumbnail: this is the image a customer actually
 * looks at on a product page, so it is tuned for "no visible loss"
 * rather than for the smallest possible file. */
const IMAGE_WEBP_QUALITY = 82;

/**
 * Image types converted to WebP on upload.
 *
 * SVG is deliberately absent: it is a vector, and rasterising it to
 * WebP would throw away the one property that makes it worth using.
 * GIF is absent too — sharp can write animated WebP, but a silently
 * de-animated logo is a worse failure than a slightly larger file.
 */
const WEBP_CONVERTIBLE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/avif', 'image/tiff'];
export {
  S3_CLIENT,
  MAX_FILE_SIZE,
  MAX_FILES_COUNT,
  S3_PRESIGNED_URL_EXPIRATION,
  THUMBNAIL_MAX_EDGE_PX,
  THUMBNAIL_WEBP_QUALITY,
  IMAGE_WEBP_QUALITY,
  WEBP_CONVERTIBLE_MIME_TYPES,
};
