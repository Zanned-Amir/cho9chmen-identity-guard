import { NumericTimestampedEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import {
  type Currency,
  type PayerType,
  SUBSCRIPTION_STATUS,
  type SubscriptionStatus,
} from '../../billing.types';
import { Plan } from './plan.entity';

// One live subscription per payer (incomplete/trialing/active/past_due).
@Index('uq_subscriptions_live_payer', ['payer_type', 'payer_id'], {
  unique: true,
  where: `"status" IN ('incomplete', 'trialing', 'active', 'past_due')`,
})
// The renewal cron scans by status and period end.
@Index('idx_subscriptions_status_period', ['status', 'current_period_end'])
@Entity({ name: 'subscriptions' })
export class Subscription extends NumericTimestampedEntity {
  @Column({ type: 'varchar', length: 20 })
  payer_type: PayerType;

  @Column({ type: 'bigint', transformer: bigint_transformer })
  payer_id: number;

  @Column({ type: 'bigint', transformer: bigint_transformer })
  plan_id: number;

  /** Invoices for this subscription are in this currency. */
  @Column({ type: 'varchar', length: 3 })
  currency: Currency;

  @Column({ type: 'varchar', length: 20, default: SUBSCRIPTION_STATUS.INCOMPLETE })
  status: SubscriptionStatus;

  @Column({ type: 'timestamptz', nullable: true })
  current_period_start: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  current_period_end: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  trial_ends_at: Date | null;

  /** Ends at current_period_end instead of renewing. */
  @Column({ type: 'boolean', default: false })
  cancel_at_period_end: boolean;

  /** Plan switched to at the next renewal (no proration). */
  @Column({ type: 'bigint', nullable: true, transformer: bigint_transformer })
  pending_plan_id: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  canceled_at: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  ended_at: Date | null;

  @ManyToOne(() => Plan, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'plan_id' })
  plan: Plan;

  @ManyToOne(() => Plan, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'pending_plan_id' })
  pending_plan: Plan | null;
}
