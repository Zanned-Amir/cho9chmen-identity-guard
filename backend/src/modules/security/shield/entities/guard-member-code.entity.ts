import { NumericTimestampedEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { Column, Entity, Index } from 'typeorm';

/**
 * A member's personal enrollment code (sent by email or shown in the mobile app).
 * Rotated every week; devices already connected keep working with their own device token.
 */
@Index('uq_member_code_member', ['organization_id', 'user_id'], { unique: true })
@Index('uq_member_code_code', ['code'], { unique: true })
@Entity({ name: 'shield_member_codes' })
export class GuardMemberCode extends NumericTimestampedEntity {
  @Column({ type: 'bigint', transformer: bigint_transformer })
  organization_id: number;

  @Column({ type: 'bigint', transformer: bigint_transformer })
  user_id: number;

  @Column({ type: 'varchar', length: 16 })
  code: string;

  /** How many browsers or devices this member may connect, set by the company admin. */
  @Column({ type: 'integer', default: 2 })
  max_devices: number;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  rotated_at: Date;
}
