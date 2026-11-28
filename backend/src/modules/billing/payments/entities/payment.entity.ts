import { NumericTimestampedEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import {
  type Currency,
  PAYMENT_STATUS,
  type PaymentProviderName,
  type PaymentStatus,
} from '../../billing.types';
import { Invoice } from '../../invoices/invoice.entity';

/** One attempt to pay an invoice through a provider. */
@Index('uq_payments_provider_payment', ['provider', 'provider_payment_id'], {
  unique: true,
  where: '"provider_payment_id" IS NOT NULL',
})
// The reconciliation cron looks for pending payments by age.
@Index('idx_payments_status_created', ['status', 'created_at'])
@Entity({ name: 'payments' })
export class Payment extends NumericTimestampedEntity {
  /** Our id for it, sent to the provider (Flouci developer_tracking_id, Stripe client_reference_id). */
  @Column({ type: 'varchar', length: 40, unique: true })
  reference: string;

  @Index('idx_payments_invoice')
  @Column({ type: 'bigint', transformer: bigint_transformer })
  invoice_id: number;

  @Column({ type: 'varchar', length: 20 })
  provider: PaymentProviderName;

  /** Flouci payment_id / Stripe Checkout Session id. */
  @Column({ type: 'varchar', length: 255, nullable: true })
  provider_payment_id: string | null;

  @Column({ type: 'varchar', length: 20, default: PAYMENT_STATUS.PENDING })
  status: PaymentStatus;

  @Column({ type: 'bigint', transformer: bigint_transformer })
  amount_minor: number;

  @Column({ type: 'varchar', length: 3 })
  currency: Currency;

  @Column({ type: 'bigint', default: 0, transformer: bigint_transformer })
  refunded_minor: number;

  /** Where to send the payer to pay. */
  @Column({ type: 'text', nullable: true })
  checkout_url: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  failure_reason: string | null;

  /** Raw provider responses, for debugging only. Never shown to payers. */
  @Column({ type: 'jsonb', nullable: true, select: false })
  provider_data: Record<string, any> | null;

  /** Who started it. */
  @Column({ type: 'bigint', nullable: true, transformer: bigint_transformer })
  initiated_by_id: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  paid_at: Date | null;

  @ManyToOne(() => Invoice, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'invoice_id' })
  invoice: Invoice;
}
