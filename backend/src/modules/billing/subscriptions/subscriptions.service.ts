import { HttpStatus, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { FilterOperator, type PaginateConfig, type PaginateQuery, paginate } from 'nestjs-paginate';
import { AppException } from 'src/common/errors/app.exception';
import { ERROR_CODE } from 'src/common/errors/error-codes';
import {
  DataSource,
  type EntityManager,
  In,
  LessThanOrEqual,
  QueryFailedError,
  Repository,
} from 'typeorm';
import { BillingNotifier } from '../billing.notifier';
import {
  BILLING_EVENTS,
  type Currency,
  ENTITLED_SUBSCRIPTION_STATUSES,
  INVOICE_STATUS,
  LIVE_SUBSCRIPTION_STATUSES,
  type Payer,
  type PlanFeatures,
  SUBSCRIPTION_STATUS,
  addInterval,
} from '../billing.types';
import { Invoice } from '../invoices/invoice.entity';
import { InvoicesService } from '../invoices/invoices.service';
import { PlanPrice } from './entities/plan-price.entity';
import { Plan } from './entities/plan.entity';
import { Subscription } from './entities/subscription.entity';
import { PlansService } from './plans.service';

/** Never-paid subscriptions are given up after this long. */
const INCOMPLETE_TTL_MS = 24 * 60 * 60 * 1000;
const CRON_BATCH = 100;

export const subscriptionPaginationConfig: PaginateConfig<Subscription> = {
  sortableColumns: ['id', 'created_at', 'current_period_end'],
  defaultSortBy: [['id', 'DESC']],
  filterableColumns: {
    status: [FilterOperator.EQ, FilterOperator.IN],
    plan_id: [FilterOperator.EQ],
    payer_type: [FilterOperator.EQ],
    payer_id: [FilterOperator.EQ],
    current_period_end: [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.BTW],
  },
  relations: ['plan'],
  maxLimit: 100,
};

/**
 * Invoice-based subscriptions, the same for every provider: each period is
 * an invoice the payer pays through a checkout link — Flouci links can't
 * charge a saved card, so nothing is ever charged automatically.
 *
 *   subscribe ── trial? ──────────────► trialing ─┐
 *       │      free price? ───────────► active ◄──┤ renewal invoice paid
 *       └─► incomplete ── 1st invoice paid ─┘     │
 *   period end ── cancel_at_period_end? ► canceled
 *              └─ invoice ─► past_due ── grace over ► expired
 */
@Injectable()
export class SubscriptionsService {
  private readonly logger = new Logger(SubscriptionsService.name);

  constructor(
    @InjectRepository(Subscription)
    private readonly subscriptionRepository: Repository<Subscription>,
    private readonly plansService: PlansService,
    private readonly invoicesService: InvoicesService,
    private readonly notifier: BillingNotifier,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2,
    private readonly dataSource: DataSource
  ) {}

  // ─── Payer actions ───────────────────────────────────────────────────

  /** The live subscription (with its plan and any unpaid invoice), or null. */
  async getCurrent(payer: Payer) {
    const subscription = await this.findLive(this.dataSource.manager, payer);
    if (!subscription) return null;
    const open_invoice = await this.dataSource.manager.findOne(Invoice, {
      where: { subscription_id: subscription.id, status: INVOICE_STATUS.OPEN },
      order: { id: 'DESC' },
    });
    return { ...subscription, open_invoice };
  }

  async subscribe(payer: Payer, plan_code: string, currency: Currency) {
    const { plan, price } = await this.plansService.getSubscribable(plan_code, currency);

    try {
      const result = await this.dataSource.transaction(async (manager) => {
        if (await this.findLive(manager, payer)) {
          throw AppException.conflict(ERROR_CODE.SUBSCRIPTION_ALREADY_EXISTS);
        }
        // One trial per payer, ever.
        const hadOne = await manager.exists(Subscription, {
          where: { payer_type: payer.type, payer_id: payer.id },
        });

        const now = new Date();
        const subscription = manager.create(Subscription, {
          payer_type: payer.type,
          payer_id: payer.id,
          plan_id: plan.id,
          currency,
        });

        if (plan.trial_days > 0 && !hadOne) {
          const end = new Date(now.getTime() + plan.trial_days * 86_400_000);
          Object.assign(subscription, {
            status: SUBSCRIPTION_STATUS.TRIALING,
            current_period_start: now,
            current_period_end: end,
            trial_ends_at: end,
          });
          return { subscription: await manager.save(subscription), invoice: null };
        }

        if (price.amount_minor === 0) {
          Object.assign(subscription, {
            status: SUBSCRIPTION_STATUS.ACTIVE,
            current_period_start: now,
            current_period_end: addInterval(now, plan.interval),
          });
          return { subscription: await manager.save(subscription), invoice: null };
        }

        subscription.status = SUBSCRIPTION_STATUS.INCOMPLETE;
        await manager.save(subscription);
        const invoice = await this.createPeriodInvoice(manager, subscription, plan, price, now);
        return { subscription, invoice };
      });

      if (result.subscription.status !== SUBSCRIPTION_STATUS.INCOMPLETE) {
        this.eventEmitter.emit(BILLING_EVENTS.SUBSCRIPTION_ACTIVATED, result.subscription);
      }
      return result;
    } catch (error) {
      // Two concurrent subscribes: the unique index on live subscriptions wins.
      if (error instanceof QueryFailedError && (error as { code?: string }).code === '23505') {
        throw AppException.conflict(ERROR_CODE.SUBSCRIPTION_ALREADY_EXISTS);
      }
      throw error;
    }
  }

  /** Stops renewal; access continues until the period ends. Unpaid ones end now. */
  async cancel(payer: Payer) {
    return this.dataSource.transaction(async (manager) => {
      const subscription = await this.requireLive(manager, payer);
      if (subscription.status === SUBSCRIPTION_STATUS.INCOMPLETE) {
        await this.end(manager, subscription, SUBSCRIPTION_STATUS.CANCELED);
        return subscription;
      }
      subscription.cancel_at_period_end = true;
      subscription.canceled_at = new Date();
      return manager.save(subscription);
    });
  }

  /** Undo a scheduled cancellation. */
  async resume(payer: Payer) {
    return this.dataSource.transaction(async (manager) => {
      const subscription = await this.requireLive(manager, payer);
      if (!subscription.cancel_at_period_end) {
        throw AppException.conflict(ERROR_CODE.SUBSCRIPTION_STATE_INVALID, {
          status: subscription.status,
        });
      }
      subscription.cancel_at_period_end = false;
      subscription.canceled_at = null;
      return manager.save(subscription);
    });
  }

  /**
   * Switches plan at the next renewal (no proration). Choosing the current
   * plan again clears a scheduled change.
   */
  async changePlan(payer: Payer, plan_code: string) {
    return this.dataSource.transaction(async (manager) => {
      const subscription = await this.requireLive(manager, payer);
      if (subscription.status === SUBSCRIPTION_STATUS.INCOMPLETE) {
        // Nothing paid yet: cancel and subscribe to the other plan instead.
        throw AppException.conflict(ERROR_CODE.SUBSCRIPTION_STATE_INVALID, {
          status: subscription.status,
        });
      }
      const { plan } = await this.plansService.getSubscribable(plan_code, subscription.currency);
      subscription.pending_plan_id = plan.id === subscription.plan_id ? null : plan.id;
      await manager.save(subscription);
      return manager.findOneOrFail(Subscription, {
        where: { id: subscription.id },
        relations: ['plan', 'pending_plan'],
      });
    });
  }

  // ─── Called when an invoice is paid (PaymentsService, same transaction) ─

  async onInvoicePaid(manager: EntityManager, invoice: Invoice) {
    if (!invoice.subscription_id) return;
    const subscription = await this.lockWithPlan(manager, invoice.subscription_id);
    if (!subscription) return;

    const now = new Date();
    switch (subscription.status) {
      case SUBSCRIPTION_STATUS.INCOMPLETE: {
        // The period starts when it's paid, not when it was ordered.
        Object.assign(subscription, {
          status: SUBSCRIPTION_STATUS.ACTIVE,
          current_period_start: now,
          current_period_end: addInterval(now, subscription.plan.interval),
        });
        break;
      }
      case SUBSCRIPTION_STATUS.ACTIVE:
      case SUBSCRIPTION_STATUS.TRIALING:
      case SUBSCRIPTION_STATUS.PAST_DUE: {
        // Renewal: continue from where the paid-for period ended.
        const start = subscription.current_period_end ?? now;
        Object.assign(subscription, {
          status: SUBSCRIPTION_STATUS.ACTIVE,
          current_period_start: start,
          current_period_end: addInterval(start, subscription.plan.interval),
        });
        break;
      }
      default: {
        // Paid after it expired/was canceled: revive it, unless the payer
        // has since started another one (then the money needs a refund).
        if (
          await this.findLive(manager, { type: subscription.payer_type, id: subscription.payer_id })
        ) {
          this.logger.warn(
            `Invoice #${invoice.id} paid for ended subscription #${subscription.id}; payer already has another — refund needed`
          );
          return;
        }
        Object.assign(subscription, {
          status: SUBSCRIPTION_STATUS.ACTIVE,
          current_period_start: now,
          current_period_end: addInterval(now, subscription.plan.interval),
          ended_at: null,
          cancel_at_period_end: false,
        });
      }
    }
    await manager.save(subscription);
    this.eventEmitter.emit(BILLING_EVENTS.SUBSCRIPTION_ACTIVATED, subscription);
  }

  // ─── Entitlements ────────────────────────────────────────────────────

  /** The features the payer's plan grants; {} without an entitled subscription. */
  async getFeatures(payer: Payer): Promise<PlanFeatures> {
    const subscription = await this.subscriptionRepository.findOne({
      where: {
        payer_type: payer.type,
        payer_id: payer.id,
        status: In([...ENTITLED_SUBSCRIPTION_STATUSES]),
      },
      relations: ['plan'],
    });
    return subscription?.plan.features ?? {};
  }

  // ─── Backoffice ──────────────────────────────────────────────────────

  list(query: PaginateQuery) {
    return paginate(query, this.subscriptionRepository, subscriptionPaginationConfig);
  }

  async get(subscription_id: number) {
    const subscription = await this.subscriptionRepository.findOne({
      where: { id: subscription_id },
      relations: ['plan', 'pending_plan'],
    });
    if (!subscription) throw new NotFoundException('Subscription not found');
    return subscription;
  }

  /** Ends it immediately and voids what's unpaid. */
  async cancelNow(subscription_id: number) {
    return this.dataSource.transaction(async (manager) => {
      const subscription = await manager.findOne(Subscription, {
        where: { id: subscription_id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!subscription) throw new NotFoundException('Subscription not found');
      if (!LIVE_SUBSCRIPTION_STATUSES.includes(subscription.status)) {
        throw AppException.conflict(ERROR_CODE.SUBSCRIPTION_STATE_INVALID, {
          status: subscription.status,
        });
      }
      subscription.canceled_at = new Date();
      await this.end(manager, subscription, SUBSCRIPTION_STATUS.CANCELED);
      return subscription;
    });
  }

  // ─── Lifecycle (SubscriptionsCron) ───────────────────────────────────

  /**
   * Periods that ended: cancel the ones set to cancel, renew free ones,
   * invoice the rest (→ past_due). Returns how many were handled.
   */
  async processRenewals(): Promise<number> {
    const due = await this.subscriptionRepository.find({
      where: {
        status: In([SUBSCRIPTION_STATUS.ACTIVE, SUBSCRIPTION_STATUS.TRIALING]),
        current_period_end: LessThanOrEqual(new Date()),
      },
      select: ['id'],
      take: CRON_BATCH,
    });
    for (const { id } of due) {
      try {
        await this.renew(id);
      } catch (error) {
        this.logger.error(`Renewal of subscription #${id} failed: ${(error as Error).message}`);
      }
    }
    return due.length;
  }

  /** past_due past the grace period, and never-paid incomplete ones → expired. */
  async processExpirations(): Promise<number> {
    const graceMs = this.configService.getOrThrow<number>('SUBSCRIPTION_GRACE_DAYS') * 86_400_000;
    const now = Date.now();
    const candidates = await this.subscriptionRepository.find({
      where: [
        {
          status: SUBSCRIPTION_STATUS.PAST_DUE,
          current_period_end: LessThanOrEqual(new Date(now - graceMs)),
        },
        {
          status: SUBSCRIPTION_STATUS.INCOMPLETE,
          created_at: LessThanOrEqual(new Date(now - INCOMPLETE_TTL_MS)),
        },
      ],
      select: ['id'],
      take: CRON_BATCH,
    });
    for (const { id } of candidates) {
      await this.dataSource.transaction(async (manager) => {
        const subscription = await manager.findOne(Subscription, {
          where: { id },
          lock: { mode: 'pessimistic_write' },
        });
        if (
          subscription &&
          (subscription.status === SUBSCRIPTION_STATUS.PAST_DUE ||
            subscription.status === SUBSCRIPTION_STATUS.INCOMPLETE)
        ) {
          await this.end(manager, subscription, SUBSCRIPTION_STATUS.EXPIRED);
        }
      });
    }
    return candidates.length;
  }

  private async renew(subscription_id: number) {
    let invoiced: Invoice | null = null;
    let ended: Subscription | null = null;

    await this.dataSource.transaction(async (manager) => {
      const subscription = await this.lockWithPlan(manager, subscription_id);
      const now = new Date();
      if (
        !subscription?.current_period_end ||
        subscription.current_period_end > now ||
        (subscription.status !== SUBSCRIPTION_STATUS.ACTIVE &&
          subscription.status !== SUBSCRIPTION_STATUS.TRIALING)
      ) {
        return; // handled meanwhile
      }

      if (subscription.cancel_at_period_end) {
        await this.end(manager, subscription, SUBSCRIPTION_STATUS.CANCELED);
        ended = subscription;
        return;
      }

      if (subscription.pending_plan_id) {
        subscription.plan_id = subscription.pending_plan_id;
        subscription.pending_plan_id = null;
        subscription.plan = await manager.findOneByOrFail(Plan, { id: subscription.plan_id });
      }

      const price = await manager.findOne(PlanPrice, {
        where: { plan_id: subscription.plan_id, currency: subscription.currency },
      });
      if (!price) {
        this.logger.error(
          `Subscription #${subscription.id}: plan #${subscription.plan_id} has no ${subscription.currency} price; ending it`
        );
        await this.end(manager, subscription, SUBSCRIPTION_STATUS.CANCELED);
        ended = subscription;
        return;
      }

      const start = subscription.current_period_end;
      if (price.amount_minor === 0) {
        subscription.status = SUBSCRIPTION_STATUS.ACTIVE;
        subscription.current_period_start = start;
        subscription.current_period_end = addInterval(start, subscription.plan.interval);
        await manager.save(subscription);
        return;
      }

      // Still entitled while past_due; the period moves on once paid.
      subscription.status = SUBSCRIPTION_STATUS.PAST_DUE;
      await manager.save(subscription);
      invoiced = await this.createPeriodInvoice(
        manager,
        subscription,
        subscription.plan,
        price,
        start
      );
    });

    if (invoiced) await this.notifier.invoiceIssued(invoiced);
    if (ended) this.eventEmitter.emit(BILLING_EVENTS.SUBSCRIPTION_ENDED, ended);
  }

  private createPeriodInvoice(
    manager: EntityManager,
    subscription: Subscription,
    plan: Plan,
    price: PlanPrice,
    period_start: Date
  ) {
    const period_end = addInterval(period_start, plan.interval);
    return this.invoicesService.create(manager, {
      payer: { type: subscription.payer_type, id: subscription.payer_id },
      currency: subscription.currency,
      subscription_id: subscription.id,
      period_start,
      period_end,
      description: `${plan.name} subscription`,
      items: [
        {
          label: `${plan.name} (${plan.interval}ly)`,
          description: `${period_start.toISOString().slice(0, 10)} → ${period_end.toISOString().slice(0, 10)}`,
          quantity: 1,
          unit_amount_minor: price.amount_minor,
        },
      ],
    });
  }

  private async end(
    manager: EntityManager,
    subscription: Subscription,
    status: typeof SUBSCRIPTION_STATUS.CANCELED | typeof SUBSCRIPTION_STATUS.EXPIRED
  ) {
    subscription.status = status;
    subscription.ended_at = new Date();
    await manager.save(subscription);
    await this.invoicesService.voidOpenForSubscription(manager, subscription.id);
    if (status === SUBSCRIPTION_STATUS.EXPIRED) {
      this.notifier.subscriptionExpired(subscription);
    }
  }

  private findLive(manager: EntityManager, payer: Payer) {
    return manager.findOne(Subscription, {
      where: {
        payer_type: payer.type,
        payer_id: payer.id,
        status: In([...LIVE_SUBSCRIPTION_STATUSES]),
      },
      relations: ['plan', 'pending_plan'],
    });
  }

  private async requireLive(manager: EntityManager, payer: Payer) {
    const subscription = await manager.findOne(Subscription, {
      where: {
        payer_type: payer.type,
        payer_id: payer.id,
        status: In([...LIVE_SUBSCRIPTION_STATUSES]),
      },
      lock: { mode: 'pessimistic_write' },
    });
    if (!subscription) {
      throw new AppException(HttpStatus.NOT_FOUND, ERROR_CODE.SUBSCRIPTION_NOT_FOUND);
    }
    return subscription;
  }

  /** Row lock on the subscription alone (FOR UPDATE can't span the join), then its plan. */
  private async lockWithPlan(manager: EntityManager, subscription_id: number) {
    const subscription = await manager.findOne(Subscription, {
      where: { id: subscription_id },
      lock: { mode: 'pessimistic_write' },
    });
    if (subscription) {
      subscription.plan = await manager.findOneByOrFail(Plan, { id: subscription.plan_id });
    }
    return subscription;
  }
}
