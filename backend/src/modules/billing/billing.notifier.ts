import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Organization } from 'src/modules/identity/organization/entities/organization.entity';
import { NotificationService } from 'src/modules/platform/notification/notification.service';
import {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_TEMPLATES_TYPES,
  type NotifyInput,
} from 'src/modules/platform/notification/types/notification.types';
import { Repository } from 'typeorm';
import { PAYER_TYPE, type Payer } from './billing.types';
import type { Invoice } from './invoices/invoice.entity';
import type { Subscription } from './subscriptions/entities/subscription.entity';

/**
 * In-app notices to whoever pays: the user, or the organization's owner.
 * Best effort — a notification never fails the billing step it reports.
 */
@Injectable()
export class BillingNotifier {
  private readonly logger = new Logger(BillingNotifier.name);

  constructor(
    private readonly notificationService: NotificationService,
    @InjectRepository(Organization)
    private readonly organizationRepository: Repository<Organization>
  ) {}

  async invoiceIssued(invoice: Invoice) {
    await this.send({ type: invoice.payer_type, id: invoice.payer_id }, (recipient) => ({
      channel: NOTIFICATION_CHANNELS.IN_APP,
      type: NOTIFICATION_TEMPLATES_TYPES.BILLING_INVOICE_ISSUED,
      recipient_user_ids: [recipient],
      data: {
        invoice_id: invoice.id,
        number: invoice.number ?? '',
        total_minor: invoice.total_minor,
        currency: invoice.currency,
        due_at: invoice.due_at?.toISOString() ?? null,
      },
    }));
  }

  async paymentSucceeded(invoice: Invoice) {
    await this.send({ type: invoice.payer_type, id: invoice.payer_id }, (recipient) => ({
      channel: NOTIFICATION_CHANNELS.IN_APP,
      type: NOTIFICATION_TEMPLATES_TYPES.BILLING_PAYMENT_SUCCEEDED,
      recipient_user_ids: [recipient],
      data: {
        invoice_id: invoice.id,
        number: invoice.number ?? '',
        total_minor: invoice.total_minor,
        currency: invoice.currency,
      },
    }));
  }

  subscriptionExpired(subscription: Subscription) {
    // Fire and forget: called from inside the expiring transaction.
    void this.send({ type: subscription.payer_type, id: subscription.payer_id }, (recipient) => ({
      channel: NOTIFICATION_CHANNELS.IN_APP,
      type: NOTIFICATION_TEMPLATES_TYPES.BILLING_SUBSCRIPTION_EXPIRED,
      recipient_user_ids: [recipient],
      data: { subscription_id: subscription.id, plan_id: subscription.plan_id },
    }));
  }

  private async send(payer: Payer, build: (recipient: number) => NotifyInput) {
    try {
      const recipient = await this.recipient(payer);
      if (recipient) await this.notificationService.notify(build(recipient));
    } catch (error) {
      this.logger.warn(`Billing notification not sent: ${(error as Error).message}`);
    }
  }

  private async recipient(payer: Payer): Promise<number | null> {
    if (payer.type === PAYER_TYPE.USER) return payer.id;
    const organization = await this.organizationRepository.findOne({
      where: { id: payer.id },
      select: ['id', 'owner_id'],
    });
    return organization?.owner_id ?? null;
  }
}
