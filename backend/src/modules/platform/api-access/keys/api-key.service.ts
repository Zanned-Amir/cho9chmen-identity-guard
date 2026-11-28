import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { paginate, type PaginateQuery, type Paginated } from 'nestjs-paginate';
import Redis from 'ioredis';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { REDIS_CLIENT } from 'src/modules/integrations/redis/constant/redis.constant';
import { AppException } from 'src/common/errors/app.exception';
import { ERROR_CODE } from 'src/common/errors/error-codes';
import { ApiKey } from '../entities/api-key.entity';
import {
  API_KEY_CAPABILITIES,
  API_KEY_ID_BYTES,
  API_KEY_PREFIX,
  API_KEY_SECRET_BYTES,
  API_KEY_STATUS,
  DEFAULT_API_KEY_LIFETIME_DAYS,
  MAX_API_KEY_LIFETIME_DAYS,
  type ApiKeyEnvironment,
  type ApiKeyPermission,
  type ApiKeyResource,
} from '../types/api-key.types';
import { apiKeysPaginationConfig } from './pagination/api-keys.pagination';

/** How long a verified key stays cached. Short enough that a revocation
 * takes effect almost immediately even without the explicit invalidation
 * below, long enough to keep a busy partner off the database. */
const KEY_CACHE_TTL_SECONDS = 30;

/** `last_used_at` is for moderation, not analytics, so it does not need
 * to be written on every request — once a minute per key is plenty and
 * keeps a busy integration from turning reads into writes. */
const TOUCH_THROTTLE_SECONDS = 60;

/** Turns a chosen number of days into an absolute expiry, never past the
 * ceiling. Clamped here rather than trusted from the request: the DTO
 * validates it too, but this is the last word. */
function resolveExpiry(days?: number): Date {
  const requested = days ?? DEFAULT_API_KEY_LIFETIME_DAYS;
  const capped = Math.min(Math.max(1, requested), MAX_API_KEY_LIFETIME_DAYS);
  return new Date(Date.now() + capped * 86_400_000);
}

/** How long a rotated key's previous secret keeps working, so the consumer
 * can deploy the new one without a window of total failure — the same
 * reasoning as the refresh-token reuse grace. */
const ROTATION_GRACE_HOURS = 24;

export interface IssuedKey {
  record: ApiKey;
  /** The full `app_live_<id>_<secret>` value. Returned exactly once, at
   * creation or rotation, and never recoverable afterwards. */
  plaintext: string;
}

@Injectable()
export class ApiKeyService {
  private readonly logger = new Logger(ApiKeyService.name);

  constructor(
    @InjectRepository(ApiKey)
    private readonly keyRepository: Repository<ApiKey>,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  // ─── Issuing ───────────────────────────────────────────────────────────

  async issueApiKey(input: {
    label: string;
    permissions: ApiKeyPermission[];
    environment?: ApiKeyEnvironment;
    expiresInDays?: number;
    allowedIps?: string[];
    createdBy?: number | null;
  }): Promise<IssuedKey> {
    this.assertApiKeyPermissionsGrantable(input.permissions);

    const keyId = randomBytes(API_KEY_ID_BYTES).toString('hex');
    const secret = randomBytes(API_KEY_SECRET_BYTES).toString('base64url');
    const environment = input.environment ?? 'live';
    const prefix = API_KEY_PREFIX[environment];
    const plaintext = `${prefix}_${keyId}_${secret}`;

    const record = this.keyRepository.create({
      key_id: keyId,
      secret_hash: this.hashApiKeySecret(secret),
      display_prefix: `${prefix}_${keyId.slice(0, 6)}`,
      label: input.label,
      environment,
      permissions: input.permissions,
      status: API_KEY_STATUS.active,
      expires_at: resolveExpiry(input.expiresInDays),
      allowed_ips: input.allowedIps ?? [],
      created_by: input.createdBy ?? null,
    });

    return { record: await this.keyRepository.save(record), plaintext };
  }

  /**
   * Issues a new secret for an existing key, leaving the old one valid
   * for {@link ROTATION_GRACE_HOURS}. The key's identity, grants and
   * usage history are unchanged — only the secret moves.
   */
  async rotateApiKey(id: number): Promise<IssuedKey> {
    const record = await this.findApiKeyOrFail(id);
    const secret = randomBytes(API_KEY_SECRET_BYTES).toString('base64url');
    const prefix = API_KEY_PREFIX[record.environment];

    record.previous_secret_hash = record.secret_hash;
    record.previous_secret_expires_at = new Date(
      Date.now() + ROTATION_GRACE_HOURS * 3_600_000,
    );
    record.secret_hash = this.hashApiKeySecret(secret);

    const saved = await this.keyRepository.save(record);
    await this.invalidateApiKeyCache(saved.key_id);

    return {
      record: saved,
      plaintext: `${prefix}_${saved.key_id}_${secret}`,
    };
  }

  // ─── Verification ──────────────────────────────────────────────────────

  /**
   * Resolves a presented key to its record, or null if it doesn't match.
   *
   * Status, expiry and IP are deliberately *not* judged here — the guard
   * does that, so it can tell a partner "revoked" apart from "disabled"
   * apart from "never existed". This only answers: is this really that
   * key's secret?
   */
  async verifyApiKey(presented: string): Promise<ApiKey | null> {
    const parsed = this.parseApiKey(presented);
    if (!parsed) return null;

    const record = await this.loadApiKeyByKeyId(parsed.keyId);
    if (!record) return null;

    const presentedHash = this.hashApiKeySecret(parsed.secret);

    if (this.apiKeyHashesMatch(presentedHash, record.secret_hash)) return record;

    // A rotated key's old secret, still inside its grace window.
    if (
      record.previous_secret_hash &&
      record.previous_secret_expires_at &&
      record.previous_secret_expires_at.getTime() > Date.now() &&
      this.apiKeyHashesMatch(presentedHash, record.previous_secret_hash)
    ) {
      return record;
    }

    return null;
  }

  /** Records that a key was used, at most once per throttle window. */
  async touchApiKey(key: ApiKey, ip: string | null): Promise<void> {
    try {
      const marker = `api-key:touch:${key.key_id}`;
      const fresh = await this.redis.set(
        marker,
        '1',
        'EX',
        TOUCH_THROTTLE_SECONDS,
        'NX',
      );
      if (!fresh) return;

      await this.keyRepository.update(key.id, {
        last_used_at: new Date(),
        last_used_ip: ip,
      });
    } catch (error) {
      // Never let bookkeeping fail a partner's read.
      this.logger.warn(
        `Could not record usage for key ${key.key_id}: ${(error as Error).message}`,
      );
    }
  }

  // ─── Lifecycle ─────────────────────────────────────────────────────────

  /** Paginated like every other admin list — see apiKeysPaginationConfig
   * for why last_used_at is sortable (it is the field moderation runs
   * on) and why the secret hashes are excluded from the selection. */
  async listApiKeys(query: PaginateQuery): Promise<Paginated<ApiKey>> {
    return paginate(
      query,
      this.keyRepository,
      apiKeysPaginationConfig,
    );
  }

  async findApiKeyOrFail(id: number): Promise<ApiKey> {
    const record = await this.keyRepository.findOne({ where: { id } });
    if (!record) {
      throw AppException.badRequest(ERROR_CODE.API_KEY_INVALID);
    }
    return record;
  }

  async updateApiKey(
    id: number,
    changes: {
      label?: string;
      permissions?: ApiKeyPermission[];
      expiresInDays?: number;
      allowedIps?: string[];
    },
  ): Promise<ApiKey> {
    const record = await this.findApiKeyOrFail(id);

    if (changes.permissions) {
      this.assertApiKeyPermissionsGrantable(changes.permissions);
      record.permissions = changes.permissions;
    }
    if (changes.label !== undefined) record.label = changes.label;
    if (changes.expiresInDays !== undefined) {
      // Re-dated from now, which is what "extend to 6 months" means to
      // the person clicking it.
      record.expires_at = resolveExpiry(changes.expiresInDays);
    }
    if (changes.allowedIps !== undefined) {
      record.allowed_ips = changes.allowedIps;
    }

    const saved = await this.keyRepository.save(record);
    await this.invalidateApiKeyCache(saved.key_id);
    return saved;
  }

  async setApiKeyStatus(
    id: number,
    status: (typeof API_KEY_STATUS)[keyof typeof API_KEY_STATUS],
    reason?: string,
  ): Promise<ApiKey> {
    const record = await this.findApiKeyOrFail(id);
    record.status = status;

    if (status === API_KEY_STATUS.revoked) {
      record.revoked_at = new Date();
      record.revoked_reason = reason ?? null;
      // A revoked key's old secret must die with it, or the grace window
      // would outlive the revocation.
      record.previous_secret_hash = null;
      record.previous_secret_expires_at = null;
    }

    const saved = await this.keyRepository.save(record);
    await this.invalidateApiKeyCache(saved.key_id);
    return saved;
  }

  /**
   * Deletes the key outright.
   *
   * The cache is dropped *before* the row, not after: a verified key is
   * cached for KEY_CACHE_TTL_SECONDS, so deleting the row first would
   * leave a window where a credential that no longer exists still
   * authenticates. Nothing references this row by foreign key — the usage
   * counters live in Redis under the key_id and expire on their own, and
   * the audit log keeps its own copy of the label — so there is nothing
   * left dangling.
   */
  async deleteApiKey(id: number): Promise<ApiKey> {
    const record = await this.findApiKeyOrFail(id);

    await this.invalidateApiKeyCache(record.key_id);
    await this.keyRepository.delete(id);

    return record;
  }

  // ─── Internals ─────────────────────────────────────────────────────────

  /**
   * SHA-256, deliberately. See ApiKey.secret_hash — the secret is
   * 256 bits of CSPRNG output, so there is no brute force for a slow hash
   * to slow down, and bcrypt here would tax every partner request.
   */
  private hashApiKeySecret(secret: string): string {
    return createHash('sha256').update(secret).digest('hex');
  }

  /** Constant-time, so verification cannot be turned into an oracle by
   * timing how long a mismatch takes. */
  private apiKeyHashesMatch(a: string, b: string): boolean {
    const left = Buffer.from(a, 'hex');
    const right = Buffer.from(b, 'hex');
    if (left.length !== right.length) return false;
    return timingSafeEqual(left, right);
  }

  private parseApiKey(
    presented: string,
  ): { keyId: string; secret: string } | null {
    // app_live_<keyId>_<secret> — the secret is base64url and may itself
    // contain no underscore, so a fixed split from the left is safe.
    const parts = presented.split('_');
    if (parts.length !== 4) return null;

    const [vendor, env, keyId, secret] = parts;
    const prefix = `${vendor}_${env}`;
    const known = Object.values(API_KEY_PREFIX).includes(
      prefix as (typeof API_KEY_PREFIX)[ApiKeyEnvironment],
    );

    if (!known || !keyId || !secret) return null;
    return { keyId, secret };
  }

  private async loadApiKeyByKeyId(keyId: string): Promise<ApiKey | null> {
    const cacheKey = `api-key:record:${keyId}`;

    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) return this.reviveApiKeyDates(JSON.parse(cached));
    } catch {
      // A cache miss must never be fatal — fall through to the database.
    }

    const record = await this.keyRepository.findOne({ where: { key_id: keyId } });
    if (!record) return null;

    try {
      await this.redis.set(
        cacheKey,
        JSON.stringify(record),
        'EX',
        KEY_CACHE_TTL_SECONDS,
      );
    } catch {
      // Same again: caching is an optimisation, not a requirement.
    }

    return record;
  }

  /** JSON round-tripping turns the timestamptz columns into strings; the
   * guard compares them as Dates. */
  private reviveApiKeyDates(raw: ApiKey): ApiKey {
    for (const field of [
      'expires_at',
      'previous_secret_expires_at',
      'revoked_at',
      'last_used_at',
    ] as const) {
      const value = raw[field];
      if (typeof value === 'string') {
        (raw[field] as unknown as Date) = new Date(value);
      }
    }
    return raw;
  }

  /** Dropped on every change so a revocation or a narrowed grant takes
   * effect now rather than when the TTL happens to lapse — the reason
   * this is an opaque key and not a JWT in the first place. */
  private async invalidateApiKeyCache(keyId: string): Promise<void> {
    try {
      await this.redis.del(`api-key:record:${keyId}`);
    } catch (error) {
      this.logger.warn(
        `Could not invalidate cached key ${keyId}: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Refuses anything outside API_KEY_CAPABILITIES — the server's own
   * check, so a hand-made API call cannot grant a key something the admin
   * UI would never have offered (an internal resource, or `manage`).
   */
  private assertApiKeyPermissionsGrantable(permissions: ApiKeyPermission[]): void {
    const invalid: string[] = [];

    for (const grant of permissions) {
      const allowed = API_KEY_CAPABILITIES[grant.resource as ApiKeyResource];
      if (!allowed) {
        invalid.push(grant.resource);
        continue;
      }
      for (const action of grant.actions) {
        if (!allowed.includes(action)) invalid.push(`${grant.resource}:${action}`);
      }
    }

    if (invalid.length > 0) {
      throw AppException.badRequest(ERROR_CODE.API_KEY_INVALID_PERMISSION, {
        invalid,
      });
    }
  }
}
