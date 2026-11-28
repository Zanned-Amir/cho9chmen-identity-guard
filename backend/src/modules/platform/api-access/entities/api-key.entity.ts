import { Column, Entity, Index } from 'typeorm';
import { NumericTimestampedEntity } from 'src/database/base.entity';
import {
  API_KEY_STATUS,
  type ApiKeyEnvironment,
  type ApiKeyStatus,
  type ApiKeyPermission,
} from '../types/api-key.types';

/**
 * A credential issued to an outside platform (a partner integration, an
 * internal tool) to read a narrow slice of data over /api/external/v1.
 *
 * Not a User and not a Session: those model a person with a browser, a
 * rotating access token and a role. This is a machine with one long-lived
 * secret that has to be revocable the instant someone decides it should
 * be — which is the whole reason it is an opaque key looked up here
 * rather than a JWT nobody can recall before it expires.
 */
// ─── Index ───────────────────────────────────────────────────────────
// key_id: the public half of the key, read on every partner request.
// status: filters the admin list, and gates every authentication.
@Index(['key_id'], { unique: true })
@Index(['status'])
@Entity('api_keys')
export class ApiKey extends NumericTimestampedEntity {
  /**
   * The public half of the key, embedded in the token the partner sends.
   * Lets verification load exactly one row instead of testing the secret
   * against every hash in the table.
   */
  @Column({ type: 'varchar', length: 32 })
  key_id: string;

  /**
   * SHA-256 of the secret half — deliberately a *fast* hash.
   *
   * bcrypt/argon exist to slow down brute force against low-entropy human
   * passwords. This secret is 256 bits of CSPRNG output: there is nothing
   * to brute force, and a slow hash would add ~100ms to every single
   * partner request for no security gain.
   */
  @Column({ type: 'varchar', length: 64 })
  secret_hash: string;

  /** Shown in the admin list so a key is recognisable without revealing
   * it: `app_live_a1b2c3d4…`. */
  @Column({ type: 'varchar', length: 40 })
  display_prefix: string;

  /** Who this was issued to, in the admin's own words. */
  @Column({ type: 'varchar', length: 120 })
  label: string;

  @Column({ type: 'varchar', length: 16, default: 'live' })
  environment: ApiKeyEnvironment;

  /**
   * The grants, same `{ resource, actions }` shape the internal
   * permission system uses (see API_KEY_RESOURCE for why the vocabulary
   * differs). jsonb rather than a join table: keys are few, their grants
   * are small, and a new partner resource then needs no migration. Index
   * it with GIN if "which keys can read analytics?" ever needs to be
   * fast.
   */
  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  permissions: ApiKeyPermission[];

  @Column({ type: 'varchar', length: 16, default: API_KEY_STATUS.active })
  status: ApiKeyStatus;

  /**
   * Forced rotation. Null means never expires, which should be the
   * exception — a credential outside your building deserves an end date.
   */
  @Column({ type: 'timestamptz', nullable: true })
  expires_at: Date | null;

  /**
   * Optional egress allowlist. Partner platforms usually call from a
   * small set of static addresses, so this is cheap defence in depth:
   * a stolen key is useless from anywhere else. Empty means any address.
   */
  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  allowed_ips: string[];

  /**
   * The single most useful field for moderation: it is how you find the
   * dormant keys that are safe to revoke, and how you notice a partner
   * has silently stopped calling.
   */
  @Column({ type: 'timestamptz', nullable: true })
  last_used_at: Date | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  last_used_ip: string | null;

  /**
   * Set while a rotated key is still honoured. Rotation issues a new
   * secret immediately but leaves the old one working until this passes,
   * so a partner can deploy the new value without a window where every
   * request fails — the same grace-window reasoning as refresh-token
   * rotation.
   */
  @Column({ type: 'varchar', length: 64, nullable: true })
  previous_secret_hash: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  previous_secret_expires_at: Date | null;

  /** Staff member who issued it, for the audit trail. */
  @Column({ type: 'bigint', nullable: true })
  created_by: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  revoked_at: Date | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  revoked_reason: string | null;
}
