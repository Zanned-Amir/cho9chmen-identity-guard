import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { APP_TIMEZONE } from 'src/common/constant/time.constant';
import { CronLockService } from 'src/common/services/cron-lock.service';
import { PaymentsService } from './payments/payments.service';
import { SubscriptionsService } from './subscriptions/subscriptions.service';

@Injectable()
export class BillingCron {
  private readonly logger = new Logger(BillingCron.name);

  constructor(
    private readonly subscriptionsService: SubscriptionsService,
    private readonly paymentsService: PaymentsService,
    private readonly cronLockService: CronLockService
  ) {}

  /** Ended periods → renewal invoices / cancellations; grace over → expired. */
  @Cron('*/15 * * * *', { timeZone: APP_TIMEZONE })
  async runSubscriptionLifecycle() {
    await this.cronLockService.runExclusive('billing:subscriptions', 60 * 10, async () => {
      const renewed = await this.subscriptionsService.processRenewals();
      const expired = await this.subscriptionsService.processExpirations();
      if (renewed || expired) {
        this.logger.log(`Subscriptions: ${renewed} renewal(s) handled, ${expired} expired`);
      }
    });
  }

  /** Pending payments whose webhook never arrived: ask the provider. */
  @Cron('*/10 * * * *', { timeZone: APP_TIMEZONE })
  async reconcilePayments() {
    await this.cronLockService.runExclusive('billing:reconcile', 60 * 5, async () => {
      const checked = await this.paymentsService.reconcilePending();
      if (checked) this.logger.log(`Reconciled ${checked} pending payment(s)`);
    });
  }
}
