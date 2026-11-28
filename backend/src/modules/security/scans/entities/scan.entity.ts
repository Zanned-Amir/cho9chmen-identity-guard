import { NumericTimestampedEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { Organization } from 'src/modules/identity/organization/entities/organization.entity';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import type {
  ExtractedIndicator,
  HeuristicSignal,
  ManipulationTechnique,
  RedFlag,
  ScanChannel,
  ScanInputType,
  ScanSource,
  ScanVerdict,
  ThreatCategory,
} from '../../security.types';

@Index('idx_scans_user', ['user_id', 'id'])
@Index('idx_scans_organization', ['organization_id', 'id'])
@Index('idx_scans_verdict_created', ['verdict', 'created_at'])
@Entity({ name: 'security_scans' })
export class Scan extends NumericTimestampedEntity {
  @Column({ type: 'bigint', nullable: true, transformer: bigint_transformer })
  user_id: number | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'user_id' })
  user: User | null;

  @Column({ type: 'bigint', nullable: true, transformer: bigint_transformer })
  organization_id: number | null;

  @ManyToOne(() => Organization, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organization_id' })
  organization: Organization | null;

  /** Partner key that submitted it, for API scans. */
  @Column({ type: 'varchar', length: 64, nullable: true })
  api_key_id: string | null;

  @Column({ type: 'varchar', length: 20 })
  source: ScanSource;

  @Column({ type: 'varchar', length: 20 })
  channel: ScanChannel;

  @Column({ type: 'varchar', length: 10 })
  input_type: ScanInputType;

  @Column({ type: 'text', nullable: true })
  content: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  sender: string | null;

  @Column({ type: 'varchar', length: 12 })
  verdict: ScanVerdict;

  @Column({ type: 'smallint' })
  risk_score: number;

  @Column({ type: 'varchar', length: 30 })
  category: ThreatCategory;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  techniques: ManipulationTechnique[];

  @Column({ type: 'varchar', length: 120, nullable: true })
  impersonated_brand: string | null;

  @Column({ type: 'varchar', length: 300 })
  summary: string;

  @Column({ type: 'text' })
  explanation: string;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  red_flags: RedFlag[];

  @Column({ type: 'jsonb', default: () => "'[]'" })
  advice: string[];

  @Column({ type: 'jsonb', default: () => "'[]'" })
  indicators: ExtractedIndicator[];

  @Column({ type: 'jsonb', default: () => "'[]'" })
  heuristic_signals: HeuristicSignal[];

  @Column({ type: 'varchar', length: 20, nullable: true })
  language: string | null;

  /** False when the AI was unavailable and only the rule engine ran. */
  @Column({ type: 'boolean', default: true })
  ai_analyzed: boolean;

  /** The user flagged this to the community threat feed. */
  @Column({ type: 'boolean', default: false })
  reported: boolean;

  /** The user disagreed with the verdict (feeds model evaluation). */
  @Column({ type: 'varchar', length: 12, nullable: true })
  user_feedback: 'correct' | 'wrong' | null;
}
