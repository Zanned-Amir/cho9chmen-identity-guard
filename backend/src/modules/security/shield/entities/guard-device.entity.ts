import { NumericTimestampedEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { Column, Entity, Index } from 'typeorm';

/**
 * A browser connected with a member's code. Holds a device token (only its hash is stored)
 * and a last-seen time for the console's device list. Never a visited URL.
 */
@Index('uq_member_device_token', ['token_hash'], { unique: true })
@Entity({ name: 'shield_member_devices' })
export class GuardDevice extends NumericTimestampedEntity {
  @Column({ type: 'bigint', transformer: bigint_transformer })
  organization_id: number;

  @Column({ type: 'bigint', transformer: bigint_transformer })
  user_id: number;

  @Column({ type: 'varchar', length: 64 })
  token_hash: string;

  /** e.g. "Chrome · Windows", sent by the extension when it connects. */
  @Column({ type: 'varchar', length: 80, nullable: true })
  label: string | null;

  /** Browser User-Agent at connection time, to debug a member's setup. Not a browsing record. */
  @Column({ type: 'varchar', length: 300, nullable: true })
  user_agent: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  last_seen_at: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  revoked_at: Date | null;
}
