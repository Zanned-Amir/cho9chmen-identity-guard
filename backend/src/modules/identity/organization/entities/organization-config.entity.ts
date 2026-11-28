import { NumericTimestampedEntity } from 'src/database/base.entity';
import { int_transformer } from 'src/database/transformers';
import { Column, Entity, JoinColumn, OneToOne } from 'typeorm';
import { Organization } from './organization.entity';

@Entity({ name: 'organization_configs' })
export class OrganizationConfig extends NumericTimestampedEntity {
  // Unique through the one-to-one join column below.
  @Column({ type: 'bigint', transformer: int_transformer })
  organization_id: number;

  /** Also the language of emails sent on the organization's behalf. */
  @Column({ type: 'varchar', length: 5, default: 'en' })
  language: string;

  @Column({ type: 'varchar', length: 64, default: 'UTC' })
  timezone: string;

  @Column({ type: 'varchar', length: 7, nullable: true })
  primary_color: string | null;

  @Column({ type: 'boolean', default: true })
  email_notifications_enabled: boolean;

  @Column({ type: 'boolean', default: true })
  sms_notifications_enabled: boolean;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, unknown> | null;

  @OneToOne(
    () => Organization,
    (organization) => organization.config,
    { onDelete: 'CASCADE' }
  )
  @JoinColumn({ name: 'organization_id' })
  organization: Organization;
}
