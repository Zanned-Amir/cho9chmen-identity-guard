import { NumericTimestampedEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import {
  type Currency,
  INVOICE_STATUS,
  type InvoiceStatus,
  type PayerType,
} from '../billing.types';
import { Subscription } from '../subscriptions/entities/subscription.entity';

/** One line, with its computed amounts frozen at creation. */
export interface InvoiceLine {
  label: string;
  description?: string | null;
  quantity: number;
  unit_amount_minor: number;
  /** Percent, e.g. 19 for 19 %. */
  tax_rate: number;
  subtotal_minor: number;
  tax_minor: number;
  total_minor: number;
}

/** Who was billed, as it stood when the invoice was issued. */
export interface InvoiceBillingDetails {
  name: string;
  email?: string | null;
  company?: string | null;
  tax_id?: string | null;
  address?: string | null;
  country_code?: string | null;
}

@Index('idx_invoices_payer', ['payer_type', 'payer_id', 'id'])
@Entity({ name: 'invoices' })
export class Invoice extends NumericTimestampedEntity {
  @Column({ type: 'varchar', length: 20 })
  payer_type: PayerType;

  @Column({ type: 'bigint', transformer: bigint_transformer })
  payer_id: number;

  @Column({ type: 'bigint', nullable: true, transformer: bigint_transformer })
  subscription_id: number | null;

  /** INV-2026-000042; assigned when issued (drafts have none). */
  @Column({ type: 'varchar', length: 30, unique: true, nullable: true })
  number: string | null;

  @Column({ type: 'varchar', length: 20, default: INVOICE_STATUS.DRAFT })
  status: InvoiceStatus;

  @Column({ type: 'varchar', length: 3 })
  currency: Currency;

  @Column({ type: 'jsonb' })
  items: InvoiceLine[];

  @Column({ type: 'bigint', transformer: bigint_transformer })
  subtotal_minor: number;

  @Column({ type: 'bigint', transformer: bigint_transformer })
  tax_minor: number;

  @Column({ type: 'bigint', transformer: bigint_transformer })
  total_minor: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description: string | null;

  @Column({ type: 'jsonb', nullable: true })
  billing_details: InvoiceBillingDetails | null;

  /** For subscription invoices: the period this one pays for. */
  @Column({ type: 'timestamptz', nullable: true })
  period_start: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  period_end: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  issued_at: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  due_at: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  paid_at: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  voided_at: Date | null;

  @ManyToOne(() => Subscription, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'subscription_id' })
  subscription: Subscription | null;
}
