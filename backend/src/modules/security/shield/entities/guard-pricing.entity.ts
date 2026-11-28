import { NumericTimestampedEntity } from 'src/database/base.entity';
import { Column, Entity } from 'typeorm';

/** One volume bracket: from `min_seats` employees, every employee costs `price` per month. */
export interface GuardPricingTier {
  min_seats: number;
  price: number;
}

/**
 * Company pricing, a single row (id 1) edited in the platform backoffice (/backoffice/shield/pricing)
 * and read by the public site's pricing section and estimator. Amounts in DT, excluding VAT.
 */
@Entity({ name: 'shield_pricing' })
export class GuardPricing extends NumericTimestampedEntity {
  /** Companies up to this size use Cho9chmen for free. */
  @Column({ type: 'integer', default: 10 })
  free_seats: number;

  /** Sorted by min_seats; the whole company pays the price of the bracket it falls in. */
  @Column({ type: 'jsonb' })
  tiers: GuardPricingTier[];

  /** From this size on, the site shows "on quote" next to the last bracket. */
  @Column({ type: 'integer', default: 1000 })
  quote_from_seats: number;

  @Column({ type: 'numeric', precision: 5, scale: 2, default: 17 })
  annual_discount_pct: number;

  @Column({ type: 'numeric', precision: 5, scale: 2, default: 10 })
  own_ai_key_discount_pct: number;

  @Column({ type: 'numeric', precision: 5, scale: 2, default: 30 })
  nonprofit_discount_pct: number;

  @Column({ type: 'numeric', precision: 5, scale: 2, default: 19 })
  vat_pct: number;

  @Column({ type: 'integer', default: 30 })
  trial_days: number;
}

export const DEFAULT_PRICING_TIERS: GuardPricingTier[] = [
  { min_seats: 11, price: 6 },
  { min_seats: 51, price: 5.5 },
  { min_seats: 201, price: 5 },
  { min_seats: 501, price: 4.5 },
  { min_seats: 1001, price: 4 },
];
