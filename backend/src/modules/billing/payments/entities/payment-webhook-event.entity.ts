import { NumericBaseEntity } from 'src/database/base.entity';
import { Column, CreateDateColumn, Entity, Unique } from 'typeorm';
import type { PaymentProviderName } from '../../billing.types';

/**
 * Webhook events already handled. Providers retry deliveries; inserting
 * here first makes a second delivery of the same event a no-op.
 */
@Unique('uq_payment_webhook_event', ['provider', 'event_id'])
@Entity({ name: 'payment_webhook_events' })
export class PaymentWebhookEvent extends NumericBaseEntity {
  @Column({ type: 'varchar', length: 20 })
  provider: PaymentProviderName;

  @Column({ type: 'varchar', length: 255 })
  event_id: string;

  @CreateDateColumn({ type: 'timestamptz', update: false })
  received_at: Date;
}
