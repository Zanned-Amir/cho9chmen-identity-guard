import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, type QueryRunner, Repository } from 'typeorm';
import { paginate, type PaginateQuery } from 'nestjs-paginate';
import { ConfigService } from '@nestjs/config';
import sharp from 'sharp';

import { FileReference } from './entities/file.entity';
import { filesPaginationConfig } from './pagination/files.pagination';
import type {
  EntityType,
  FileContent,
  FileOptions,
  FileUrlVariant,
} from './types/files.types';
import {
  S3_CLIENT,
  S3_PRESIGNED_URL_EXPIRATION,
  THUMBNAIL_MAX_EDGE_PX,
  THUMBNAIL_WEBP_QUALITY,
  IMAGE_WEBP_QUALITY,
  WEBP_CONVERTIBLE_MIME_TYPES,
} from './constant/files.constant';

import {
  DeleteObjectCommand,
  DeleteObjectTaggingCommand,
  GetObjectCommand,
  GetObjectTaggingCommand,
  HeadObjectCommand,
  PutObjectCommand,
  PutObjectTaggingCommand,
  type S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl as getS3SignedUrl } from '@aws-sdk/s3-request-presigner';
import { getSignedUrl as getCloudFrontSignedUrl } from '@aws-sdk/cloudfront-signer';

import { SAFE_MAGIKA_LABELS } from 'src/common/utils/file.utils';

@Injectable()
export class FilesService implements OnModuleInit {
  private readonly bucket: string;
  private readonly logger = new Logger(FilesService.name);

  private readonly cdnEnabled: boolean;
  private readonly cdnDomain?: string;
  private readonly signPrivateWithCdn: boolean;
  private readonly cfKeyPairId?: string;
  private readonly cfPrivateKey?: string;

  // Every presigned URL was being re-minted from scratch on every call to
  // resolveFileUrl — same file, brand new query string (signature, date)
  // every time. The API response looked identical either way, but to a
  // browser it is a different URL, so it is a different cache entry: every
  // product image was downloaded again in full on every page view, no
  // matter the connection. Reusing the URL until shortly before it
  // actually expires is what lets the browser's own HTTP cache do its job.
  // Keyed by S3 key, so its size is bounded by how many distinct files
  // exist, not by request volume.
  private readonly presignedUrlCache = new Map<
    string,
    { url: string; expiresAt: number }
  >();
  // Shaved off the real presign expiry so a URL already in flight when it
  // is handed out can never expire mid-download.
  private static readonly URL_CACHE_SAFETY_MARGIN_SECONDS = 60;

  // Generated lazily, the first time a "thumbnail" variant of a given key
  // is actually requested — not at upload time. This is what backfills
  // every file that already existed before thumbnails did, with no
  // migration script to run: the first listing page that asks for one
  // pays the resize cost, everyone after gets the small file straight
  // from S3/MinIO. Set once confirmed to exist so repeat requests in the
  // same process skip the HeadObject check entirely.
  private readonly thumbnailReadyCache = new Set<string>();
  // Collapses concurrent first-requests for the same key (a listing page
  // fetches a batch of product images in one call) into a single resize
  // instead of racing several uploads of the same thumbnail.
  private readonly thumbnailInFlight = new Map<string, Promise<string>>();

  /** Same two caches for the full-size WebP variant. Separate from the
   * thumbnail ones so a generated thumbnail never makes the service
   * believe a WebP original exists, or the other way round. */
  private readonly webpReadyCache = new Set<string>();
  private readonly webpInFlight = new Map<string, Promise<string>>();

  constructor(
    @InjectRepository(FileReference)
    private readonly fileRepository: Repository<FileReference>,
    private readonly configService: ConfigService,
    @Inject(S3_CLIENT) private readonly s3Client: S3Client,
    private readonly dataSource: DataSource,
  ) {
    this.bucket = this.configService.getOrThrow<string>('S3_BUCKET');

    this.cdnEnabled =
      this.configService.get<string>('FILES_CDN_ENABLED', 'false') === 'true';

    this.cdnDomain = this.configService.get<string>('CDN_DOMAIN') || undefined;

    this.signPrivateWithCdn =
      this.configService.get<string>('FILES_CDN_SIGN_PRIVATE', 'false') ===
      'true';

    this.cfKeyPairId =
      this.configService.get<string>('CLOUDFRONT_KEY_PAIR_ID') || undefined;

    this.cfPrivateKey = this.configService
      .get<string>('CLOUDFRONT_PRIVATE_KEY')
      ?.replace(/\\n/g, '\n');

    this.validateCdnConfig();
  }

  async onModuleInit() {}

  async createFile(
    file: FileOptions,
    queryRunner: QueryRunner,
  ): Promise<FileReference> {
    const {
      file: multerFile,
      key,
      metadata,
      tags,
      entity_type,
      entity_id,
      is_public,
    } = file;

    const { mimetype, buffer, originalname } = multerFile;

    const stored = await this.toWebpUpload(buffer, key, mimetype);

    await this.uploadToS3(
      stored.key,
      stored.buffer,
      stored.contentType,
      metadata,
      tags,
    );

    try {
      return await queryRunner.manager.save(FileReference, {
        file_name: file.file_name,
        original_name: originalname,
        path: stored.key,
        content_type: stored.contentType,
        size_bytes: stored.buffer.byteLength,
        metadata,
        is_public: !!is_public,
        entity_type,
        entity_id,
      } as { entity_type: EntityType } & any);
    } catch (error) {
      await this.deleteFromS3(stored.key);
      throw error;
    }
  }

  async createFiles(
    files: FileOptions[],
    queryRunner: QueryRunner,
  ): Promise<FileReference[]> {
    const uploadedKeys: string[] = [];
    // Keyed by the original key, because that is what the row-building
    // pass below still has in hand.
    const storedByKey = new Map<
      string,
      { buffer: Buffer; key: string; contentType: string }
    >();

    try {
      await Promise.all(
        files.map(async ({ file: multerFile, key, metadata, tags }) => {
          const stored = await this.toWebpUpload(
            multerFile.buffer,
            key,
            multerFile.mimetype,
          );
          storedByKey.set(key, stored);

          await this.uploadToS3(
            stored.key,
            stored.buffer,
            stored.contentType,
            metadata,
            tags,
          );
          uploadedKeys.push(stored.key);
        }),
      );

      const filesToSave = files.map(
        ({
          file: multerFile,
          key,
          metadata,
          file_name,
          entity_type,
          entity_id,
          is_public,
        }: { entity_type: EntityType } & any) => {
          const stored = storedByKey.get(key);
          return queryRunner.manager.create(FileReference, {
            file_name,
            original_name: multerFile.originalname,
            path: stored?.key ?? key,
            content_type: stored?.contentType ?? multerFile.mimetype,
            size_bytes: stored?.buffer.byteLength ?? multerFile.size,
            metadata,
            is_public: !!is_public,
            entity_type,
            entity_id,
          });
        },
      );

      return await queryRunner.manager.save(FileReference, filesToSave);
    } catch (error) {
      if (uploadedKeys.length > 0) {
        this.logger.warn(`Rolling back ${uploadedKeys.length} S3 uploads...`);
        await Promise.allSettled(
          uploadedKeys.map((key) => this.deleteFromS3(key)),
        );
      }
      throw error;
    }
  }

  async createFilesWithUrls(files: FileOptions[]) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const createdFiles = await this.createFiles(files, queryRunner);
      const fileIds = createdFiles.map((f) => f.id);
      await queryRunner.commitTransaction();
      return await this.getFilesUrls(fileIds);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async deleteFilesByIds(file_ids: number[]): Promise<{ count: number }> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const result = await this.deleteFiles(file_ids, queryRunner);
      await queryRunner.commitTransaction();
      return result;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async deleteFile(file_id: number, queryRunner: QueryRunner): Promise<void> {
    const file = await queryRunner.manager.findOneBy(FileReference, {
      id: file_id,
    });

    if (!file) {
      throw new NotFoundException(`File #${file_id} not found`);
    }

    await queryRunner.manager.delete(FileReference, { id: file_id });

    const result = await Promise.allSettled([this.deleteFromS3(file.path)]);

    if (result[0].status === 'rejected') {
      this.logger.error(
        `S3 delete failed for key "${file.path}" — manual cleanup required`,
        result[0].reason,
      );
    }
  }

  async deleteFiles(
    file_ids: number[],
    queryRunner: QueryRunner,
  ): Promise<{ count: number }> {
    const files = await queryRunner.manager.find(FileReference, {
      where: { id: In(file_ids) },
    });

    if (files.length !== file_ids.length) {
      const foundIds = files.map((f) => f.id);
      const missing = file_ids.filter((id) => !foundIds.includes(id));
      throw new NotFoundException(
        `Files not found for IDs: [${missing.join(', ')}]`,
      );
    }

    await queryRunner.manager.delete(FileReference, { id: In(file_ids) });

    const results = await Promise.allSettled(
      files.map((file) => this.deleteFromS3(file.path)),
    );

    const failed = results
      .map((r, i) => ({ result: r, file: files[i] }))
      .filter(({ result }) => result.status === 'rejected');

    if (failed.length > 0) {
      this.logger.error(
        `S3 delete failed for ${failed.length}/${files.length} files — manual cleanup required`,
        failed.map(({ file, result }) => ({
          id: file.id,
          key: file.path,
          reason: (result as PromiseRejectedResult).reason,
        })),
      );
    }

    return { count: files.length };
  }

  async getFiles(query: PaginateQuery) {
    return await paginate(query, this.fileRepository, filesPaginationConfig);
  }

  async getFileById(file_id: number): Promise<FileReference> {
    const file = await this.fileRepository.findOneBy({ id: file_id });

    if (!file) {
      throw new NotFoundException(`File #${file_id} not found`);
    }

    return file;
  }

  async getFilesUrls(
    file_ids: number[],
    variant: FileUrlVariant = 'original',
  ): Promise<{ id: number; url: string }[]> {
    const files = await this.fileRepository.find({
      where: { id: In(file_ids) },
      select: ['id', 'path', 'is_public', 'content_type'],
    });

    return await Promise.all(
      files.map(async (file) => ({
        id: file.id,
        url: await this.resolveFileUrl(
          file.path,
          file.is_public,
          file.content_type,
          variant,
        ),
      })),
    );
  }

  async getFileUrlsByEntity(
    entity_type: EntityType,
    entity_id: string,
    variant: FileUrlVariant = 'original',
  ): Promise<{ id: number; url: string }[]> {
    const files = await this.fileRepository.find({
      where: { entity_type, entity_id },
      select: ['id', 'path', 'is_public', 'content_type'],
    });

    return await Promise.all(
      files.map(async (file) => ({
        id: file.id,
        url: await this.resolveFileUrl(
          file.path,
          file.is_public,
          file.content_type,
          variant,
        ),
      })),
    );
  }

  async getFileUrlById(
    file_id: number,
    variant: FileUrlVariant = 'original',
  ): Promise<{ id: number; url: string }> {
    const file = await this.fileRepository.findOne({
      where: { id: file_id },
      select: ['id', 'path', 'is_public', 'content_type'],
    });

    if (!file) {
      throw new NotFoundException(`File #${file_id} not found`);
    }

    return {
      id: file.id,
      url: await this.resolveFileUrl(
        file.path,
        file.is_public,
        file.content_type,
        variant,
      ),
    };
  }

  private validateCdnConfig(): void {
    if (!this.cdnEnabled) return;

    if (!this.cdnDomain) {
      throw new Error(
        'FILES_CDN_ENABLED=true but CDN_DOMAIN is not configured',
      );
    }

    if (this.signPrivateWithCdn && (!this.cfKeyPairId || !this.cfPrivateKey)) {
      throw new Error(
        'FILES_CDN_SIGN_PRIVATE=true but CLOUDFRONT_KEY_PAIR_ID or CLOUDFRONT_PRIVATE_KEY is missing',
      );
    }
  }

  private async uploadToS3(
    key: string,
    buffer: Buffer,
    mimetype: string,
    metadata?: Record<string, string>,
    tags?: Record<string, string>,
  ): Promise<void> {
    await this.s3Client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: mimetype,
        Metadata: this.buildS3Metadata(metadata),
        Tagging: tags ? this.buildS3Tags(tags) : undefined,
      }),
    );
  }

  private async deleteFromS3(key: string): Promise<void> {
    await this.s3Client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );

    // Thumbnails and the lazily-generated full-size WebP (ensureThumbnail/
    // ensureWebp) never get a FileReference row of their own, so
    // deleteFile/deleteFiles don't know about them — without this cleanup
    // they'd be left orphaned in storage. Best-effort and kept separate
    // from the delete above: a key that was never generated (or was
    // already WebP) makes this a no-op DELETE, not a real failure, and
    // that must never turn a successful delete of the real file into a
    // reported one.
    for (const derivedKey of [this.thumbnailKeyFor(key), this.webpKeyFor(key)]) {
      if (derivedKey === key) continue;

      try {
        await this.s3Client.send(
          new DeleteObjectCommand({
            Bucket: this.bucket,
            Key: derivedKey,
          }),
        );
      } catch (error) {
        this.logger.warn(
          `Derived-image cleanup failed for "${derivedKey}" — manual cleanup may be required`,
          error,
        );
      }
    }
  }

  /** `products/abc123.png` → `products/abc123.thumb.webp`. Deterministic
   * so resolving a thumbnail never needs a DB lookup of its own — the
   * original's own key is all that's needed. */
  private webpKeyFor(key: string): string {
    const lastDot = key.lastIndexOf('.');
    const withoutExt = lastDot === -1 ? key : key.slice(0, lastDot);
    return `${withoutExt}.webp`;
  }

  private thumbnailKeyFor(key: string): string {
    const lastDot = key.lastIndexOf('.');
    const withoutExt = lastDot === -1 ? key : key.slice(0, lastDot);
    return `${withoutExt}.thumb.webp`;
  }

  private async objectExists(key: string): Promise<boolean> {
    try {
      await this.s3Client.send(
        new HeadObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      return true;
    } catch {
      // MinIO/S3/RustFS don't agree on one exact shape for "not found" —
      // treated the same as any other head failure: assume absent and let
      // generation (or its own failure) sort it out, rather than trying to
      // pattern-match every provider's error.
      return false;
    }
  }

  /**
   * The stored bytes for a set of file ids, for callers that need the
   * content itself rather than a URL to it — the Médiathèque's "download
   * these" action, which zips them server-side.
   *
   * Server-side and not a browser fetch of the signed URLs, because the
   * object store is a different origin from the admin: a client-side zip
   * would need CORS opened on the bucket for the whole admin origin,
   * which is a permanent, much wider grant than one authenticated
   * endpoint.
   *
   * Sequential on purpose. This runs on a request thread and the result
   * is buffered whole; fanning out N concurrent GETs to save a little
   * wall-clock time is how one person downloading a large selection
   * becomes everyone else's slow request.
   */
  async getFileContents(file_ids: number[]): Promise<FileContent[]> {
    if (file_ids.length === 0) return [];

    const files = await this.fileRepository.find({
      where: { id: In(file_ids) },
    });

    const contents: FileContent[] = [];
    for (const file of files) {
      try {
        contents.push({
          id: file.id,
          name: file.original_name || file.file_name,
          content_type: file.content_type,
          body: await this.downloadFromS3(file.path),
        });
      } catch (error) {
        // One unreadable object must not cost the caller the rest of
        // their selection — the row can outlive the object it points at.
        this.logger.error(
          `Could not read file ${file.id} (${file.path}) for download`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }

    return contents;
  }

  private async downloadFromS3(key: string): Promise<Buffer> {
    const result = await this.s3Client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
    );
    const bytes = await result.Body!.transformToByteArray();
    return Buffer.from(bytes);
  }

  /**
   * Converts an uploaded image to WebP before it is stored.
   *
   * The catalogue is mostly photographs, and a JPEG straight from a
   * phone is routinely several times the size of the same picture as
   * WebP. Thumbnails were already WebP; this makes the full-size image
   * — the one a product page actually loads — match.
   *
   * Converted here rather than in the controllers so every upload path
   * gets it: product images, category and brand art, media library,
   * editor inserts. The key gets a .webp extension so what is stored,
   * what the row says, and what the CDN serves all agree.
   *
   * Never fails an upload. If sharp cannot read the buffer the original
   * is stored unchanged: a slightly larger image is a much better
   * outcome than refusing someone their photo.
   */
  private async toWebpUpload(
    buffer: Buffer,
    key: string,
    contentType: string,
  ): Promise<{ buffer: Buffer; key: string; contentType: string }> {
    if (!WEBP_CONVERTIBLE_MIME_TYPES.includes(contentType)) {
      return { buffer, key, contentType };
    }

    try {
      const converted = await sharp(buffer)
        .webp({ quality: IMAGE_WEBP_QUALITY })
        .toBuffer();

      // Only worth it if it actually got smaller. A PNG screenshot of
      // flat colour can come out larger as WebP, and storing the bigger
      // file would be the opposite of the point.
      if (converted.byteLength >= buffer.byteLength) {
        return { buffer, key, contentType };
      }

      return {
        buffer: converted,
        key: key.replace(/\.[^./]+$/, '') + '.webp',
        contentType: 'image/webp',
      };
    } catch (error) {
      this.logger.warn(
        `WebP conversion failed for ${key}, storing the original: ${(error as Error).message}`,
      );
      return { buffer, key, contentType };
    }
  }

  /**
   * Serves a WebP copy of an image that was stored before uploads were
   * converted.
   *
   * New uploads are already WebP (toWebpUpload), so this exists for the
   * catalogue that was there first: rather than a migration that
   * rewrites every object in the bucket, the copy is made the first time
   * someone actually looks at the image, then cached. An image nobody
   * views costs nothing, and there is no batch job to schedule.
   *
   * Falls back to the original on any failure, so a picture that cannot
   * be converted still loads.
   */
  private async ensureWebp(
    key: string,
    contentType: string,
  ): Promise<string> {
    if (!WEBP_CONVERTIBLE_MIME_TYPES.includes(contentType)) return key;

    const webpKey = this.webpKeyFor(key);
    if (this.webpReadyCache.has(key)) return webpKey;

    const inFlight = this.webpInFlight.get(key);
    if (inFlight) return inFlight;

    const generate = (async () => {
      try {
        if (await this.objectExists(webpKey)) {
          this.webpReadyCache.add(key);
          return webpKey;
        }

        const original = await this.downloadFromS3(key);
        const converted = await sharp(original)
          .webp({ quality: IMAGE_WEBP_QUALITY })
          .toBuffer();

        // Same guard as on upload: a WebP that came out bigger is not
        // worth serving, and caching the original key stops this being
        // retried on every view.
        if (converted.byteLength >= original.byteLength) {
          this.webpReadyCache.add(key);
          return key;
        }

        await this.uploadToS3(webpKey, converted, 'image/webp');
        this.webpReadyCache.add(key);
        return webpKey;
      } catch (error) {
        this.logger.warn(
          `WebP conversion failed for "${key}", serving the original instead`,
          error,
        );
        return key;
      } finally {
        this.webpInFlight.delete(key);
      }
    })();

    this.webpInFlight.set(key, generate);
    return generate;
  }

  /**
   * Returns the key of a small, WebP thumbnail for `key`, generating it
   * on first request if it doesn't exist yet — this is what backfills
   * every file uploaded before thumbnails existed, with no migration
   * script needed. Never throws: a source that isn't an image, or any
   * failure along the way (corrupt file, S3 hiccup), falls back to
   * `key` itself so a broken thumbnail never means a broken image.
   */
  private async ensureThumbnail(
    key: string,
    contentType: string,
  ): Promise<string> {
    const thumbKey = this.thumbnailKeyFor(key);

    if (this.thumbnailReadyCache.has(key)) return thumbKey;
    if (!contentType.startsWith('image/')) return key;

    const inFlight = this.thumbnailInFlight.get(key);
    if (inFlight) return inFlight;

    const generate = (async () => {
      try {
        if (await this.objectExists(thumbKey)) {
          this.thumbnailReadyCache.add(key);
          return thumbKey;
        }

        const original = await this.downloadFromS3(key);
        const resized = await sharp(original)
          .resize(THUMBNAIL_MAX_EDGE_PX, THUMBNAIL_MAX_EDGE_PX, {
            fit: 'inside',
            withoutEnlargement: true,
          })
          .webp({ quality: THUMBNAIL_WEBP_QUALITY })
          .toBuffer();

        await this.uploadToS3(thumbKey, resized, 'image/webp');
        this.thumbnailReadyCache.add(key);
        return thumbKey;
      } catch (error) {
        this.logger.warn(
          `Thumbnail generation failed for "${key}", serving the original instead`,
          error,
        );
        return key;
      } finally {
        this.thumbnailInFlight.delete(key);
      }
    })();

    this.thumbnailInFlight.set(key, generate);
    return generate;
  }

  private getCdnUrl(key: string): string {
    if (!this.cdnDomain) {
      throw new Error('CDN_DOMAIN is not configured');
    }

    return `${this.cdnDomain.replace(/\/+$/, '')}/${key}`;
  }

  private async getSignedCdnUrl(key: string): Promise<string> {
    if (!this.cfKeyPairId || !this.cfPrivateKey) {
      throw new Error(
        'CloudFront signed URL requested but signer configuration is missing',
      );
    }

    return this.getCachedUrl(`cf:${key}`, async () => {
      const expiresAt =
        Math.floor(Date.now() / 1000) + S3_PRESIGNED_URL_EXPIRATION;

      return getCloudFrontSignedUrl({
        url: this.getCdnUrl(key),
        keyPairId: this.cfKeyPairId!,
        privateKey: this.cfPrivateKey!,
        dateLessThan: new Date(expiresAt * 1000).toISOString(),
      });
    });
  }

  private async getS3PrivateUrl(key: string): Promise<string> {
    return this.getCachedUrl(`s3:${key}`, () =>
      getS3SignedUrl(
        this.s3Client,
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: key,
          // Told to the browser via the actual S3/MinIO response headers —
          // without it, reusing the same URL wouldn't be enough on its own
          // to get a cache hit if the object's own metadata never asked to
          // be cached at all. Capped just under the URL's own remaining
          // lifetime so a cached response never outlives the link that
          // fetched it.
          ResponseCacheControl: `public, max-age=${
            S3_PRESIGNED_URL_EXPIRATION -
            FilesService.URL_CACHE_SAFETY_MARGIN_SECONDS
          }`,
        }),
        { expiresIn: S3_PRESIGNED_URL_EXPIRATION },
      ),
    );
  }

  /** Returns the same URL for `cacheKey` until shortly before it actually
   * expires instead of asking `generate` for a fresh one on every call —
   * see presignedUrlCache's own comment for why that reuse is the whole
   * point. */
  private async getCachedUrl(
    cacheKey: string,
    generate: () => Promise<string>,
  ): Promise<string> {
    const cached = this.presignedUrlCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) return cached.url;

    const url = await generate();
    this.presignedUrlCache.set(cacheKey, {
      url,
      expiresAt:
        Date.now() +
        (S3_PRESIGNED_URL_EXPIRATION -
          FilesService.URL_CACHE_SAFETY_MARGIN_SECONDS) *
          1000,
    });
    return url;
  }

  private async resolveFileUrl(
    key: string,
    is_public: boolean,
    contentType: string,
    variant: FileUrlVariant = 'original',
  ): Promise<string> {
    const resolvedKey =
      variant === 'thumbnail'
        ? await this.ensureThumbnail(key, contentType)
        : await this.ensureWebp(key, contentType);

    if (!this.cdnEnabled) {
      return await this.getS3PrivateUrl(resolvedKey);
    }

    if (is_public) {
      return this.getCdnUrl(resolvedKey);
    }

    if (this.signPrivateWithCdn) {
      return this.getSignedCdnUrl(resolvedKey);
    }

    return await this.getS3PrivateUrl(resolvedKey);
  }

  private async getObjectTags(key: string): Promise<Record<string, string>> {
    const result = await this.s3Client.send(
      new GetObjectTaggingCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );

    return Object.fromEntries(
      result.TagSet?.map(({ Key, Value }) => [Key, Value]) ?? [],
    );
  }

  private async setObjectTags(key: string, tags: Record<string, string>) {
    return await this.s3Client.send(
      new PutObjectTaggingCommand({
        Bucket: this.bucket,
        Key: key,
        Tagging: {
          TagSet: Object.entries(tags).map(([Key, Value]) => ({ Key, Value })),
        },
      }),
    );
  }

  private async deleteObjectTags(key: string) {
    return await this.s3Client.send(
      new DeleteObjectTaggingCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );
  }

  /**
   * Makes object metadata safe to sign.
   *
   * S3 metadata rides in `x-amz-meta-*` HTTP headers, and header values
   * are ASCII. The AWS SDK signs the string it was given but the bytes on
   * the wire differ once a value carries anything above 0x7E, so the
   * server recomputes a different signature and refuses the upload —
   * "SignatureDoesNotMatch", or "headers present which were not signed"
   * depending on the byte sequence. It is not a proxy problem: uploading
   * straight to MinIO on loopback fails identically.
   *
   * This is why uploads worked locally and failed on the server: the
   * filename is passed through as metadata, and a French one ("café.png",
   * "décoration.jpg") is all it takes.
   *
   * Encoded only when it has to be, so an ASCII filename stays readable
   * in the MinIO console instead of turning into percent-escapes. Same
   * treatment buildS3Tags already applied to tags — which is why tagging
   * never hit this.
   */
  private buildS3Metadata(
    metadata?: Record<string, string>,
  ): Record<string, string> | undefined {
    if (!metadata) return undefined;

    return Object.fromEntries(
      Object.entries(metadata).map(([key, value]) => [
        key,
        // Printable ASCII only: space (0x20) through tilde (0x7E).
        /^[ -~]*$/.test(value) ? value : encodeURIComponent(value),
      ]),
    );
  }

  private buildS3Tags(tags?: Record<string, string>): string {
    if (!tags) return '';
    return Object.entries(tags)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join('&');
  }
}
