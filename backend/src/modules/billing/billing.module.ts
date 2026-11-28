import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Organization } from 'src/modules/identity/organization/entities/organization.entity';
import { NotificationModule } from 'src/modules/platform/notification/notification.module';
import { AdminBillingController } from './admin-billing.controller';
import {
  BillingCatalogController,
  MyBillingController,
  OrganizationBillingController,
} from './billing-payer.controllers';
import { BillingCron } from './billing.cron';
import { BillingNotifier } from './billing.notifier';
import { Invoice } from './invoices/invoice.entity';
import { InvoicesService } from './invoices/invoices.service';
import { PaymentWebhookEvent } from './payments/entities/payment-webhook-event.entity';
import { Payment } from './payments/entities/payment.entity';
import { PaymentWebhooksController } from './payments/payment-webhooks.controller';
import { PaymentsService } from './payments/payments.service';
import { FlouciProvider } from './payments/providers/flouci.provider';
import { PaymentProviderRegistry } from './payments/providers/payment-provider.registry';
import { StripeProvider } from './payments/providers/stripe.provider';
import { PlanPrice } from './subscriptions/entities/plan-price.entity';
import { Plan } from './subscriptions/entities/plan.entity';
import { Subscription } from './subscriptions/entities/subscription.entity';
import { PlansService } from './subscriptions/plans.service';
import { PlanFeatureGuard } from './subscriptions/requires-feature';
import { SubscriptionsService } from './subscriptions/subscriptions.service';

/**
 * Invoices, payments (Flouci, Stripe) and invoice-based subscriptions, for
 * users and organizations alike (PAYER_TYPE). One module on purpose: a
 * payment settling marks its invoice paid and renews its subscription in
 * the same transaction.
 *
 * Elsewhere: @RequiresFeature('x') on a route (import this module), or
 * SubscriptionsService.getFeatures(payer) for limits; BILLING_EVENTS for
 * reacting to payments without depending on this module's internals.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Invoice,
      Payment,
      PaymentWebhookEvent,
      Plan,
      PlanPrice,
      Subscription,
      Organization,
    ]),
    NotificationModule,
  ],
  controllers: [
    BillingCatalogController,
    MyBillingController,
    OrganizationBillingController,
    PaymentWebhooksController,
    AdminBillingController,
  ],
  providers: [
    InvoicesService,
    PaymentsService,
    PlansService,
    SubscriptionsService,
    BillingNotifier,
    BillingCron,
    FlouciProvider,
    StripeProvider,
    PaymentProviderRegistry,
    PlanFeatureGuard,
  ],
  exports: [SubscriptionsService, PlanFeatureGuard, InvoicesService],
})
export class BillingModule {}
