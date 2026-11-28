import { NumericTimestampedEntity } from 'src/database/base.entity';
import { Column, Entity, Index } from 'typeorm';

export type GuardFeedbackChoice = 'legitimate' | 'should_block';

/**
 * "Cho9chmen got this wrong" reports, aggregated: one row per domain + choice + verdict,
 * with a counter. Sent only when a user taps the button. No URL path, no page text, no user, no IP.
 */
@Index('uq_guard_feedback', ['domain', 'choice', 'verdict_action'], { unique: true })
@Entity({ name: 'shield_feedback' })
export class GuardFeedback extends NumericTimestampedEntity {
  @Column({ type: 'varchar', length: 253 })
  domain: string;

  @Column({ type: 'varchar', length: 16 })
  choice: GuardFeedbackChoice;

  /** What the guard had decided when the user disagreed (allow / warn / block). */
  @Column({ type: 'varchar', length: 8 })
  verdict_action: string;

  @Column({ type: 'integer', default: 0 })
  count: number;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  last_reported_at: Date;
}
