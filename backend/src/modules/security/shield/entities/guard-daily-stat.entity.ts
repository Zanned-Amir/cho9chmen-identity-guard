import { NumericBaseEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { Column, Entity, Index } from 'typeorm';

/**
 * Aggregate counters per day (and per company for enrolled employees).
 * Counts only: no URL, no user, no browsing history.
 */
@Index('uq_guard_daily_stat', ['day', 'organization_id'], { unique: true })
@Entity({ name: 'shield_daily_stats' })
export class GuardDailyStat extends NumericBaseEntity {
  @Column({ type: 'date' })
  day: string;

  /** 0 for users who are not enrolled in a company. */
  @Column({ type: 'bigint', default: 0, transformer: bigint_transformer })
  organization_id: number;

  @Column({ type: 'int', default: 0 })
  checks: number;

  @Column({ type: 'int', default: 0 })
  warnings: number;

  @Column({ type: 'int', default: 0 })
  blocks: number;

  @Column({ type: 'int', default: 0 })
  ai_calls: number;

  /** "Continue anyway" taps on a warning or block screen (a count, never who or where). */
  @Column({ type: 'int', default: 0 })
  overrides: number;

  @Column({ type: 'bigint', default: 0, transformer: bigint_transformer })
  total_latency_ms: number;

  /** Brand name → times imitated that day (names only, never URLs). */
  @Column({ type: 'jsonb', default: () => "'{}'" })
  imitated_brands: Record<string, number>;
}
