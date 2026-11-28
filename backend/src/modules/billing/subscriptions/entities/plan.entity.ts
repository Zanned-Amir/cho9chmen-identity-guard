import { NumericTimestampedEntity } from 'src/database/base.entity';
import { Column, Entity, OneToMany } from 'typeorm';
import { PLAN_INTERVAL, type PlanFeatures, type PlanInterval } from '../../billing.types';
import { PlanPrice } from './plan-price.entity';

@Entity({ name: 'plans' })
export class Plan extends NumericTimestampedEntity {
  /** Stable identifier used by clients and code, e.g. 'pro'. */
  @Column({ type: 'varchar', length: 50, unique: true })
  code: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'varchar', length: 10, default: PLAN_INTERVAL.MONTH })
  interval: PlanInterval;

  /** Days free before the first invoice; only for a payer's first subscription. */
  @Column({ type: 'int', default: 0 })
  trial_days: number;

  /**
   * What the plan grants, e.g. { api_access: true, max_members: 10 }.
   * Read live: editing it changes every subscriber. To change a price or
   * take something away from new customers only, create a new plan.
   */
  @Column({ type: 'jsonb', default: () => "'{}'" })
  features: PlanFeatures;

  /** Inactive plans can't be subscribed to; existing subscribers keep them. */
  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  @Column({ type: 'int', default: 0 })
  sort_order: number;

  @OneToMany(
    () => PlanPrice,
    (price) => price.plan,
    { cascade: true }
  )
  prices: PlanPrice[];
}
