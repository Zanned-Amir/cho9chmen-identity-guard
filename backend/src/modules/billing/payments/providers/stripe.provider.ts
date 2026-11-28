import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import { PAYMENT_PROVIDER } from '../../billing.types';
import {
  type CheckoutResult,
  type CreateCheckoutInput,
  type ParsedWebhook,
  type PaymentProvider,
  PaymentProviderError,
  type ProviderPaymentState,
  type RefundResult,
  WebhookSignatureError,
} from './payment-provider.interface';

/** Checkout Session events that can change a payment's status. */
const HANDLED_EVENTS = new Set([
  'checkout.session.completed',
  'checkout.session.async_payment_succeeded',
  'checkout.session.async_payment_failed',
  'checkout.session.expired',
]);

/**
 * Stripe (USD/EUR) through hosted Checkout Sessions in `payment` mode.
 * Our payment is one session; its id is the provider_payment_id. Amounts
 * are already in Stripe's smallest unit (cents). Webhook endpoint secret:
 * STRIPE_WEBHOOK_SECRET, for an endpoint at /api/billing/webhooks/stripe
 * subscribed to the checkout.session.* events above.
 */
@Injectable()
export class StripeProvider implements PaymentProvider {
  readonly name = PAYMENT_PROVIDER.STRIPE;
  readonly supportsPartialRefund = true;

  private readonly logger = new Logger(StripeProvider.name);
  private client: Stripe | null = null;

  constructor(private readonly configService: ConfigService) {}

  isEnabled(): boolean {
    return this.configService.get<boolean>('STRIPE_ENABLED') === true;
  }

  async createCheckout(input: CreateCheckoutInput): Promise<CheckoutResult> {
    const session = await this.call(() =>
      this.stripe().checkout.sessions.create(
        {
          mode: 'payment',
          client_reference_id: input.reference,
          customer_email: input.customer_email ?? undefined,
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: input.currency.toLowerCase(),
                unit_amount: input.amount_minor,
                product_data: { name: input.description },
              },
            },
          ],
          metadata: { payment_reference: input.reference },
          payment_intent_data: { metadata: { payment_reference: input.reference } },
          success_url: input.success_url,
          cancel_url: input.cancel_url,
        },
        // A retried create returns the same session instead of a second one.
        { idempotencyKey: `checkout-${input.reference}` }
      )
    );
    if (!session.url) throw new PaymentProviderError('Stripe returned no checkout URL');
    return { provider_payment_id: session.id, checkout_url: session.url, raw: { id: session.id } };
  }

  async getPaymentState(provider_payment_id: string): Promise<ProviderPaymentState> {
    const session = await this.call(() =>
      this.stripe().checkout.sessions.retrieve(provider_payment_id)
    );
    let status: ProviderPaymentState['status'] = 'pending';
    if (session.payment_status === 'paid' || session.payment_status === 'no_payment_required') {
      status = 'succeeded';
    } else if (session.status === 'expired') {
      status = 'expired';
    }
    return {
      status,
      amount_minor: session.amount_total ?? null,
      raw: { id: session.id, status: session.status, payment_status: session.payment_status },
    };
  }

  async refund(
    provider_payment_id: string,
    amount_minor: number | null,
    idempotency_key: string
  ): Promise<RefundResult> {
    const session = await this.call(() =>
      this.stripe().checkout.sessions.retrieve(provider_payment_id)
    );
    const paymentIntent =
      typeof session.payment_intent === 'string'
        ? session.payment_intent
        : session.payment_intent?.id;
    if (!paymentIntent) throw new PaymentProviderError('Stripe session has no payment to refund');

    const refund = await this.call(() =>
      this.stripe().refunds.create(
        {
          payment_intent: paymentIntent,
          ...(amount_minor !== null ? { amount: amount_minor } : {}),
        },
        { idempotencyKey: idempotency_key }
      )
    );
    return { refund_id: refund.id, raw: { id: refund.id, status: refund.status } };
  }

  async parseWebhook(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>
  ): Promise<ParsedWebhook | null> {
    const header = headers['stripe-signature'];
    const signature = Array.isArray(header) ? header[0] : header;
    if (!signature) throw new WebhookSignatureError('Missing Stripe-Signature');

    let event: Stripe.Event;
    try {
      event = this.stripe().webhooks.constructEvent(
        rawBody,
        signature,
        this.configService.getOrThrow<string>('STRIPE_WEBHOOK_SECRET')
      );
    } catch (error) {
      throw new WebhookSignatureError(`Invalid Stripe signature: ${(error as Error).message}`);
    }

    if (!HANDLED_EVENTS.has(event.type)) return null;
    const session = event.data.object as Stripe.Checkout.Session;
    return { event_id: event.id, provider_payment_id: session.id };
  }

  private stripe(): Stripe {
    if (!this.client) {
      // STRIPE_API_URL points the SDK at stripe-mock or a test double.
      const apiUrl = this.configService.get<string>('STRIPE_API_URL');
      const target = apiUrl ? new URL(apiUrl) : null;
      this.client = new Stripe(this.configService.getOrThrow<string>('STRIPE_SECRET_KEY'), {
        maxNetworkRetries: 2,
        timeout: 15_000,
        ...(target && {
          host: target.hostname,
          port: Number(target.port || (target.protocol === 'https:' ? 443 : 80)),
          protocol: target.protocol.replace(':', '') as 'http' | 'https',
        }),
      });
    }
    return this.client;
  }

  private async call<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      if (error instanceof PaymentProviderError) throw error;
      this.logger.warn(`Stripe call failed: ${(error as Error).message}`);
      throw new PaymentProviderError(`Stripe: ${(error as Error).message}`);
    }
  }
}
