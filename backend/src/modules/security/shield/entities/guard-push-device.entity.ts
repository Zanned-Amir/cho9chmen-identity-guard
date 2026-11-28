import { NumericTimestampedEntity } from 'src/database/base.entity';
import { Column, Entity, Index } from 'typeorm';

/**
 * An enrolled employee's phone, for company notices (test, policy change).
 * Only the Expo push token, the company and the language: no user, no device name, no IP.
 */
@Entity({ name: 'shield_push_device' })
export class GuardPushDevice extends NumericTimestampedEntity {
  @Index('uq_shield_push_device_token', { unique: true })
  @Column({ type: 'varchar', length: 200 })
  token: string;

  @Index('ix_shield_push_device_org')
  @Column({ type: 'integer' })
  organization_id: number;

  @Column({ type: 'varchar', length: 8, default: 'fr' })
  language: string;
}
