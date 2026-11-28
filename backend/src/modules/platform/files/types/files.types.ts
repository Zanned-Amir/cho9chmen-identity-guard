export interface FilesModuleOptions {
  provider: 's3' | 'minio' | 'rustfs';
}

/** 'thumbnail' resolves to a small, generated WebP copy (see
 * FilesService.ensureThumbnail) instead of the original — for a listing
 * grid or a card, not a gallery or a zoom view. */
export type FileUrlVariant = 'original' | 'thumbnail';

/** One stored object read back whole — see FilesService.getFileContents. */
export interface FileContent {
  id: number;
  /** The name it was uploaded under, which is the name to give it back. */
  name: string;
  content_type: string;
  body: Buffer;
}

export type FileOptions = {
  file: Express.Multer.File;
  file_name: string;
  entity_type: string;
  entity_id: string;
  is_public?: boolean;
  key: string;
  metadata?: Record<string, any>;
  tags?: Record<string, string>;
};

export const FileEntityName = {
  user: 'user',
} as const;

export type FileEntityName =
  (typeof FileEntityName)[keyof typeof FileEntityName];

export const ENTITES_TYPES = {
  USER: 'user',
  APP_CONFIG: 'app_config',
  // Generic bucket for standalone uploads not (yet) tied to a specific
  // record. FilesController.uploadFiles (`POST /files/upload`) tags uploads
  // with this instead of the FileOptions default 'unknown', so they're
  // actually listable.
  CONTENT: 'content',
  // Helpdesk attachments: private, served as signed URLs to the ticket's
  // customer and the agents who can see it.
  TICKET: 'ticket',
  TICKET_MESSAGE: 'ticket_message',
} as const;

export type EntityType = (typeof ENTITES_TYPES)[keyof typeof ENTITES_TYPES];

/**
 * Entity types whose files are safe to resolve for an anonymous caller.
 * File ids are sequential integers, so anything not listed here must never
 * be handed out to a public caller. Add your own public media types here.
 */
export const PUBLIC_MEDIA_ENTITY_TYPES: EntityType[] = [
  ENTITES_TYPES.APP_CONFIG,
  ENTITES_TYPES.CONTENT,
];

// Deliberately excluded, and why:
//   USER    - avatars are personal data
