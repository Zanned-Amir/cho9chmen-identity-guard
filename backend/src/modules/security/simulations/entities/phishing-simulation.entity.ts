import { NumericTimestampedEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { Organization } from 'src/modules/identity/organization/entities/organization.entity';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import type { ManipulationTechnique, RedFlag, SimulationDifficulty } from '../../security.types';

/** An AI-written training phishing message an organization uses to test its staff. */
@Index('idx_simulations_organization', ['organization_id', 'id'])
@Entity({ name: 'security_phishing_simulations' })
export class PhishingSimulation extends NumericTimestampedEntity {
  @Column({ type: 'bigint', transformer: bigint_transformer })
  organization_id: number;

  @ManyToOne(() => Organization, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: Organization;

  @Column({ type: 'bigint', nullable: true, transformer: bigint_transformer })
  created_by_id: number | null;

  @Column({ type: 'varchar', length: 300 })
  scenario: string;

  @Column({ type: 'varchar', length: 10 })
  difficulty: SimulationDifficulty;

  @Column({ type: 'varchar', length: 10 })
  channel: 'email' | 'sms';

  @Column({ type: 'varchar', length: 120 })
  sender_name: string;

  @Column({ type: 'varchar', length: 255 })
  sender_address: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  subject: string | null;

  @Column({ type: 'text' })
  body: string;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  red_flags: RedFlag[];

  @Column({ type: 'jsonb', default: () => "'[]'" })
  techniques: ManipulationTechnique[];

  @Column({ type: 'text' })
  training_tip: string;

  @Column({ type: 'varchar', length: 10, default: 'en' })
  language: string;
}
