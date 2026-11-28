import { NumericTimestampedEntity } from 'src/database/base.entity';
import { Column, Entity } from 'typeorm';

/** Platform-wide guard settings. A single row (id 1). */
@Entity({ name: 'shield_guard_policy' })
export class GuardPolicy extends NumericTimestampedEntity {
  /** Risk score from which the guard blocks credential entry. */
  @Column({ type: 'smallint', default: 50 })
  block_threshold: number;

  /** Risk score from which the guard shows a warning. */
  @Column({ type: 'smallint', default: 25 })
  warn_threshold: number;

  /** Ask the AI about unknown pages that show a credential field. */
  @Column({ type: 'boolean', default: true })
  ai_enabled: boolean;

  @Column({ type: 'varchar', length: 60, default: 'claude-haiku-5-5' })
  ai_model: string;

  /** Users may click "continue anyway" on a block screen. */
  @Column({ type: 'boolean', default: true })
  allow_override: boolean;
}
