import { NumericTimestampedEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import type { Currency } from '../../billing.types';
import { Plan } from './plan.entity';

/** A plan's price in one currency (TND for Flouci, USD/EUR for Stripe). */
@Unique('uq_plan_price_currency', ['plan_id', 'currency'])
@Entity({ name: 'plan_prices' })
export class PlanPrice extends NumericTimestampedEntity {
  @Column({ type: 'bigint', transformer: bigint_transformer })
  plan_id: number;

  @Column({ type: 'varchar', length: 3 })
  currency: Currency;

  /** Per interval, in minor units. 0 makes the plan free in that currency. */
  @Column({ type: 'bigint', transformer: bigint_transformer })
  amount_minor: number;

  @ManyToOne(
    () => Plan,
    (plan) => plan.prices,
    { onDelete: 'CASCADE' }
  )
  @JoinColumn({ name: 'plan_id' })
  plan: Plan;
}
