import * as crypto from 'node:crypto';
import { HttpStatus, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { FilterOperator, type PaginateConfig, type PaginateQuery, paginate } from 'nestjs-paginate';
import { AppException } from 'src/common/errors/app.exception';
import { ERROR_CODE } from 'src/common/errors/error-codes';
import { Between, DataSource, IsNull, Not, Repository } from 'typeorm';
import { BillingNotifier } from '../billing.notifier';
import {
  BILLING_EVENTS,
  INVOICE_STATUS,
  PAYMENT_STATUS,
  PAYMENT_TRANSITIONS,
  type Payer,
  type PaymentProviderName,
} from '../billing.types';
import type { Invoice } from '../invoices/invoice.entity';
import { InvoicesService } from '../invoices/invoices.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { PaymentWebhookEvent } from './entities/payment-webhook-event.entity';
import { Payment } from './entities/payment.entity';
import {
  PaymentProviderError,
  type ProviderPaymentState,
} from './providers/payment-provider.interface';
import { PaymentProviderRegistry } from './providers/payment-provider.registry';

/** A pending checkout younger than this is handed back instead of a new one. */
const CHECKOUT_REUSE_MS = 15 * 60 * 1000;
/** The reconciliation cron re-checks pending payments in this age window. */
const RECONCILE_MIN_AGE_MS = 10 * 60 * 1000;
const RECONCILE_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;
const RECONCILE_BATCH = 50;

/** Raw provider JSON for the provider_data column (TypeORM's update typing wants `any`). */
const json = (value: unknown) => value as Record<string, any>;

export const paymentPaginationConfig: PaginateConfig<Payment> = {
  sortableColumns: ['id', 'created_at', 'paid_at', 'amount_minor'],
  defaultSortBy: [['id', 'DESC']],
  searchableColumns: ['reference', 'provider_payment_id'],
  filterableColumns: {
    status: [FilterOperator.EQ, FilterOperator.IN],
    provider: [FilterOperator.EQ],
    invoice_id: [FilterOperator.EQ],
    currency: [FilterOperator.EQ],
    created_at: [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.BTW],
  },
  maxLimit: 100,
};

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    @InjectRepository(Payment)
    private readonly paymentRepository: Repository<Payment>,
    private readonly providers: PaymentProviderRegistry,
    private readonly invoicesService: InvoicesService,
    private readonly subscriptionsService: SubscriptionsService,
    private readonly notifier: BillingNotifier,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2,
    private readonly dataSource: DataSource
  ) {}

  // ─── Checkout ────────────────────────────────────────────────────────

  /**
   * Starts paying one of the payer's invoices. The payment row is written
   * (pending) before the provider is called, and the provider is never
   * called inside a transaction: whatever the provider creates, we have a
   * record of it, and no database lock waits on the network.
   */
  async startCheckout(
    payer: Payer,
    invoice_id: number,
    providerName: PaymentProviderName,
    actor: { id: number; email?: string | null }
  ) {
    const invoice = await this.invoicesService.getForPayer(payer, invoice_id);
    if (invoice.status !== INVOICE_STATUS.OPEN || invoice.total_minor <= 0) {
      throw AppException.conflict(ERROR_CODE.INVOICE_NOT_PAYABLE, { status: invoice.status });
    }
    const provider = this.providers.getForCurrency(providerName, invoice.currency);

    const recent = await this.paymentRepository.findOne({
      where: {
        invoice_id: invoice.id,
        provider: providerName,
        status: PAYMENT_STATUS.PENDING,
        checkout_url: Not(IsNull()),
      },
      order: { id: 'DESC' },
    });
    if (recent && Date.now() - recent.created_at.getTime() < CHECKOUT_REUSE_MS) return recent;

    const payment = await this.paymentRepository.save(
      this.paymentRepository.create({
        reference: `pay_${crypto.randomUUID().replace(/-/g, '')}`,
        invoice_id: invoice.id,
        provider: providerName,
        amount_minor: invoice.total_minor,
        currency: invoice.currency,
        status: PAYMENT_STATUS.PENDING,
        initiated_by_id: actor.id,
      })
    );

    try {
      const checkout = await provider.createCheckout({
        reference: payment.reference,
        amount_minor: payment.amount_minor,
        currency: payment.currency,
        description: `Invoice ${invoice.number}`,
        success_url: this.returnUrl(payment.reference, 'success'),
        cancel_url: this.returnUrl(payment.reference, 'cancel'),
        webhook_url: `${this.configService.getOrThrow<string>('BACKEND_URL').replace(/\/$/, '')}/api/billing/webhooks/${providerName}`,
        customer_email: actor.email ?? null,
      });
      await this.paymentRepository.update(payment.id, {
        provider_payment_id: checkout.provider_payment_id,
        checkout_url: checkout.checkout_url,
        provider_data: json(checkout.raw),
      });
      // Re-read: provider_data is select:false and must not reach the payer.
      return this.paymentRepository.findOneByOrFail({ id: payment.id });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await this.paymentRepository.update(payment.id, {
        status: PAYMENT_STATUS.FAILED,
        failure_reason: message.slice(0, 255),
        provider_data:
          error instanceof PaymentProviderError ? json({ error: error.raw ?? null }) : null,
      });
      throw new AppException(HttpStatus.BAD_GATEWAY, ERROR_CODE.PAYMENT_PROVIDER_ERROR, {
        provider: providerName,
      });
    }
  }

  // ─── Status changes ──────────────────────────────────────────────────

  /**
   * Signature checked, then the status re-read from the provider (never
   * taken from the webhook body), then applied once: the event id is
   * recorded in the same transaction, so a retry of a handled event is a
   * no-op but a failed attempt can be retried.
   */
  async handleWebhook(
    providerName: PaymentProviderName,
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>
  ): Promise<'processed' | 'ignored' | 'duplicate' | 'unknown_payment'> {
    const provider = this.providers.get(providerName);
    const parsed = await provider.parseWebhook(rawBody, headers);
    if (!parsed) return 'ignored';

    const payment = await this.paymentRepository.findOne({
      where: { provider: providerName, provider_payment_id: parsed.provider_payment_id },
    });
    if (!payment) {
      this.logger.warn(`${providerName} webhook for unknown payment ${parsed.provider_payment_id}`);
      return 'unknown_payment';
    }

    const state = await provider.getPaymentState(parsed.provider_payment_id);
    const applied = await this.settle(payment.id, state, {
      provider: providerName,
      event_id: parsed.event_id,
    });
    return applied === 'duplicate' ? 'duplicate' : 'processed';
  }

  /** Re-read a payment's status from its provider (backoffice, reconciliation). */
  async sync(payment_id: number) {
    const payment = await this.get(payment_id);
    if (!payment.provider_payment_id) return payment;
    const state = await this.providers
      .get(payment.provider)
      .getPaymentState(payment.provider_payment_id)
      .catch((error: unknown) => {
        throw new AppException(HttpStatus.BAD_GATEWAY, ERROR_CODE.PAYMENT_PROVIDER_ERROR, {
          provider: payment.provider,
          reason: (error as Error).message,
        });
      });
    await this.settle(payment.id, state);
    return this.get(payment_id);
  }

  /** Pending payments whose webhook never came (lost, provider outage…). */
  async reconcilePending(): Promise<number> {
    const now = Date.now();
    const stale = await this.paymentRepository.find({
      where: {
        status: PAYMENT_STATUS.PENDING,
        provider_payment_id: Not(IsNull()),
        created_at: Between(
          new Date(now - RECONCILE_MAX_AGE_MS),
          new Date(now - RECONCILE_MIN_AGE_MS)
        ),
      },
      select: ['id'],
      take: RECONCILE_BATCH,
    });
    for (const { id } of stale) {
      try {
        await this.sync(id);
      } catch (error) {
        this.logger.warn(`Reconciling payment #${id} failed: ${(error as Error).message}`);
      }
    }
    return stale.length;
  }

  private async settle(
    payment_id: number,
    state: ProviderPaymentState,
    event?: { provider: PaymentProviderName; event_id: string }
  ): Promise<'applied' | 'unchanged' | 'duplicate'> {
    let paidInvoice: Invoice | null = null;

    const outcome = await this.dataSource.transaction(async (manager) => {
      if (event) {
        const inserted = await manager
          .createQueryBuilder()
          .insert()
          .into(PaymentWebhookEvent)
          .values({ provider: event.provider, event_id: event.event_id })
          .orIgnore()
          .execute();
        // ON CONFLICT DO NOTHING returns no row for an event already handled.
        if (!(inserted.raw as unknown[]).length) return 'duplicate' as const;
      }

      const payment = await manager.findOneOrFail(Payment, {
        where: { id: payment_id },
        lock: { mode: 'pessimistic_write' },
      });

      if (
        state.status === PAYMENT_STATUS.SUCCEEDED &&
        state.amount_minor !== null &&
        state.amount_minor !== payment.amount_minor
      ) {
        // Paid, but not what we asked for: never mark it paid automatically.
        this.logger.error(
          `Payment ${payment.reference}: provider reports ${state.amount_minor}, expected ${payment.amount_minor}`
        );
        await manager.update(Payment, payment.id, {
          failure_reason: `amount_mismatch: received ${state.amount_minor}`,
          provider_data: json(state.raw),
        });
        return 'unchanged' as const;
      }

      if (
        state.status === payment.status ||
        !PAYMENT_TRANSITIONS[payment.status].includes(state.status)
      ) {
        return 'unchanged' as const;
      }

      const now = new Date();
      await manager.update(Payment, payment.id, {
        status: state.status,
        provider_data: json(state.raw),
        ...(state.status === PAYMENT_STATUS.SUCCEEDED
          ? { paid_at: now, failure_reason: null }
          : { failure_reason: state.status }),
      });

      if (state.status === PAYMENT_STATUS.SUCCEEDED) {
        paidInvoice = await this.invoicesService.markPaid(manager, payment.invoice_id, now);
        await this.subscriptionsService.onInvoicePaid(manager, paidInvoice);
      }
      return 'applied' as const;
    });

    if (paidInvoice) {
      this.eventEmitter.emit(BILLING_EVENTS.INVOICE_PAID, paidInvoice);
      await this.notifier.paymentSucceeded(paidInvoice);
    }
    return outcome;
  }

  // ─── Refunds (backoffice) ────────────────────────────────────────────

  /** `amount_minor` omitted = everything still refundable. */
  async refund(payment_id: number, amount_minor?: number) {
    const payment = await this.get(payment_id);
    if (
      payment.status !== PAYMENT_STATUS.SUCCEEDED &&
      payment.status !== PAYMENT_STATUS.PARTIALLY_REFUNDED
    ) {
      throw AppException.conflict(ERROR_CODE.REFUND_NOT_ALLOWED, { status: payment.status });
    }
    if (!payment.provider_payment_id) throw AppException.conflict(ERROR_CODE.REFUND_NOT_ALLOWED);

    const remaining = payment.amount_minor - payment.refunded_minor;
    const amount = amount_minor ?? remaining;
    if (!Number.isInteger(amount) || amount <= 0 || amount > remaining) {
      throw AppException.badRequest(ERROR_CODE.REFUND_AMOUNT_INVALID, {
        remaining_minor: remaining,
      });
    }

    const provider = this.providers.get(payment.provider);
    const isFull = payment.refunded_minor === 0 && amount === payment.amount_minor;
    if (!isFull && !provider.supportsPartialRefund) {
      throw AppException.badRequest(ERROR_CODE.PARTIAL_REFUND_NOT_SUPPORTED, {
        provider: payment.provider,
      });
    }

    let refund_id: string;
    try {
      // Keyed on what's already refunded: a retried click can't refund twice.
      ({ refund_id } = await provider.refund(
        payment.provider_payment_id,
        isFull ? null : amount,
        `refund-${payment.reference}-${payment.refunded_minor}-${amount}`
      ));
    } catch (error) {
      throw new AppException(HttpStatus.BAD_GATEWAY, ERROR_CODE.PAYMENT_PROVIDER_ERROR, {
        provider: payment.provider,
        reason: (error as Error).message,
      });
    }

    await this.dataSource.transaction(async (manager) => {
      const locked = await manager.findOneOrFail(Payment, {
        where: { id: payment.id },
        lock: { mode: 'pessimistic_write' },
      });
      const refunded_minor = locked.refunded_minor + amount;
      const fully = refunded_minor >= locked.amount_minor;
      await manager.update(Payment, locked.id, {
        refunded_minor,
        status: fully ? PAYMENT_STATUS.REFUNDED : PAYMENT_STATUS.PARTIALLY_REFUNDED,
      });
      if (fully) await this.invoicesService.markRefunded(manager, locked.invoice_id);
    });

    this.logger.log(`Refunded ${amount} on payment ${payment.reference} (${refund_id})`);
    return this.get(payment.id);
  }

  // ─── Reading ─────────────────────────────────────────────────────────

  /** A payer's payments for one of their invoices (no provider internals). */
  async listForInvoice(payer: Payer, invoice_id: number) {
    await this.invoicesService.getForPayer(payer, invoice_id);
    return this.paymentRepository.find({ where: { invoice_id }, order: { id: 'DESC' } });
  }

  /** The payer's own payment, by the reference in the return URL. */
  async getByReferenceForPayer(payer: Payer, reference: string) {
    const payment = await this.paymentRepository.findOne({ where: { reference } });
    if (!payment) throw new NotFoundException('Payment not found');
    await this.invoicesService.getForPayer(payer, payment.invoice_id);
    return payment;
  }

  list(query: PaginateQuery) {
    return paginate(query, this.paymentRepository, paymentPaginationConfig);
  }

  /** With provider_data, for the backoffice. */
  async get(payment_id: number): Promise<Payment> {
    const payment = await this.paymentRepository
      .createQueryBuilder('payment')
      .addSelect('payment.provider_data')
      .where('payment.id = :payment_id', { payment_id })
      .getOne();
    if (!payment) throw new NotFoundException('Payment not found');
    return payment;
  }

  enabledProviders() {
    return this.providers.listEnabled();
  }

  private returnUrl(reference: string, result: 'success' | 'cancel') {
    const base =
      this.configService.get<string>('BILLING_RETURN_URL') ||
      `${this.configService.getOrThrow<string>('FRONTEND_URL').replace(/\/$/, '')}/billing/return`;
    const url = new URL(base);
    url.searchParams.set('payment', reference);
    url.searchParams.set('result', result);
    return url.toString();
  }
}
