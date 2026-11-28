import { BadRequestException } from '@nestjs/common';
import * as crypto from 'crypto';
import * as path from 'path';
import type { FileOptions } from 'src/modules/platform/files/types/files.types';

export function generateFileName(file: Express.Multer.File): string {
  const hash = crypto.randomBytes(3).toString('hex');
  const ext = path.extname(file.originalname).toLowerCase();
  const baseName = path
    .basename(file.originalname, ext)
    .replace(/[^a-zA-Z0-9_-]/g, '_') // sanitize
    .toLowerCase();

  return `${Date.now()}-${hash}-${baseName}${ext}`;
}

export function getFileOptions(
  file: Express.Multer.File,
  prefix: string = 'default',
  entity_type = 'unknown',
  entity_id = 'unknown',
): FileOptions {
  const key = generateFileName(file);
  return {
    file,
    key: prefix ? `${prefix}/${key}` : key,
    file_name: key,
    entity_type,
    entity_id,
    metadata: {
      originalName: file.originalname,
      entity_type,
      entity_id,
    },
  };
}

export function getMultipleFileOptions(
  files: Express.Multer.File[],
  prefix?: string,
  entity_type = 'unknown',
  entity_id = 'unknown',
): FileOptions[] {
  return files.map((file) =>
    getFileOptions(file, prefix, entity_type, entity_id),
  );
}

export function createFileFilter(allowedExtensions: string[]) {
  // Build a regex dynamically from allowed extensions
  const regex = new RegExp(`\\.(${allowedExtensions.join('|')})$`, 'i');

  return (
    req: Request,
    file: Express.Multer.File,
    cb: (error: any, acceptFile: boolean) => void,
  ) => {
    if (!file.originalname || !regex.test(file.originalname)) {
      return cb(
        new BadRequestException(
          `File must be one of types: ${allowedExtensions.join(', ')}`,
        ),
        false,
      );
    }
    cb(null, true);
  };
}

/**
 * What an image upload may be named.
 *
 * webp belongs here for two reasons that were already true before it was
 * listed: FilesService converts every upload to WebP before storing it,
 * so a WebP input is the one format that needs no conversion at all; and
 * SAFE_MAGIKA_LABELS below — the content-sniffing check that runs after
 * this one — already trusts it. Refusing it here meant the site served a
 * format it would not accept back, so saving an image from the shop and
 * re-uploading it failed.
 *
 * This is an extension check, not a content check. It is the cheap first
 * pass; SAFE_MAGIKA_LABELS is what actually decides whether the bytes are
 * what the name claims.
 */
export const filterImage = createFileFilter([
  'jpeg',
  'jpg',
  'png',
  'gif',
  'webp',
]);

export const SAFE_MAGIKA_LABELS = new Set([
  'jpeg',
  'jpg',
  'png',
  'webp',
  'gif', // product images
  'pdf', // invoices, manuals
]);
