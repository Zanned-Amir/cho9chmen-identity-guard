import { ZipArchive } from 'archiver';
import type { Response } from 'express';
import type { FileContent } from 'src/modules/platform/files/types/files.types';

/**
 * "photo.jpg", then "photo (2).jpg" — the naming a file manager uses
 * when a name is already taken, applied to entries in one archive.
 *
 * Two stored files can genuinely share an original_name (uploaded twice,
 * or by different people). Left alone, the second silently replaces the
 * first inside the archive, so a selection of ten unzips to nine.
 */
export function uniqueArchiveName(name: string, used: Set<string>): string {
  if (!used.has(name)) {
    used.add(name);
    return name;
  }

  const dot = name.lastIndexOf('.');
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const extension = dot > 0 ? name.slice(dot) : '';

  let counter = 2;
  let candidate = `${stem} (${counter})${extension}`;
  while (used.has(candidate)) {
    counter += 1;
    candidate = `${stem} (${counter})${extension}`;
  }

  used.add(candidate);
  return candidate;
}

/**
 * A Content-Disposition value that survives a non-ASCII filename.
 *
 * Header values are ASCII, and the catalogue is full of names like
 * "café.png". RFC 6266 handles it with two parameters: a stripped
 * `filename` every client understands, and a percent-encoded `filename*`
 * that modern ones prefer. Sending only the raw name either mangles it
 * or makes the header invalid outright.
 */
export function contentDisposition(name: string): string {
  const ascii = name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '');
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(
    name,
  )}`;
}

/**
 * Sends a set of stored files as a download: one file as itself, several
 * as a zip.
 *
 * Shared by the Médiathèque and the partner API rather than written
 * twice, because the details that make it correct are the ones easiest
 * to get subtly different between two copies — the single-file shortcut,
 * the duplicate-name handling, and the header encoding above. Two
 * versions of this would drift, and the drift would only show up as a
 * corrupt archive or a mangled filename at someone else's end.
 *
 * Wrapping a single image in an archive would make the common case —
 * "save this one" — a two-step unzip, so one file comes back as that
 * file, with its own content type and the name it was uploaded under.
 *
 * `store`, not `deflate`: these are images, already compressed, so
 * deflate spends CPU per byte to save almost none.
 */
export async function sendFilesAsDownload(
  response: Response,
  contents: FileContent[],
  archiveName: string,
): Promise<void> {
  if (contents.length === 1) {
    const [file] = contents;
    response.setHeader('Content-Type', file.content_type);
    response.setHeader('Content-Length', file.body.byteLength);
    response.setHeader('Content-Disposition', contentDisposition(file.name));
    response.end(file.body);
    return;
  }

  response.setHeader('Content-Type', 'application/zip');
  response.setHeader('Content-Disposition', contentDisposition(archiveName));

  // archiver 8 exposes the format classes rather than the callable
  // `archiver('zip', …)` factory earlier majors had.
  const archive = new ZipArchive({ store: true });
  archive.pipe(response);

  const used = new Set<string>();
  for (const file of contents) {
    archive.append(file.body, { name: uniqueArchiveName(file.name, used) });
  }

  await archive.finalize();
}
