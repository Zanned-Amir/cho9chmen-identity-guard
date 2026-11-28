import type { Currency, PaymentProviderName, PaymentStatus } from '../../billing.types';

export interface CreateCheckoutInput {
  /** Our payment reference; the provider echoes it back. */
  reference: string;
  amount_minor: number;
  currency: Currency;
  description: string;
  success_url: string;
  cancel_url: string;
  /** Where the provider posts status changes (Flouci); Stripe uses its dashboard config. */
  webhook_url: string;
  customer_email?: string | null;
}

export interface CheckoutResult {
  provider_payment_id: string;
  checkout_url: string;
  raw: Record<string, unknown>;
}

/** The provider's own view of a payment — the source of truth. */
export interface ProviderPaymentState {
  status: Extract<PaymentStatus, 'pending' | 'succeeded' | 'failed' | 'expired'>;
  /** What the provider says was charged; checked against our amount. */
  amount_minor: number | null;
  raw: Record<string, unknown>;
}

export interface ParsedWebhook {
  /** Unique per event; used to drop redelivered events. */
  event_id: string;
  provider_payment_id: string;
}

export interface RefundResult {
  refund_id: string;
  raw: Record<string, unknown>;
}

/**
 * One payment provider. Implementations talk to the provider only — no
 * database access; PaymentsService owns state and transactions.
 */
export interface PaymentProvider {
  readonly name: PaymentProviderName;
  readonly supportsPartialRefund: boolean;

  isEnabled(): boolean;

  createCheckout(input: CreateCheckoutInput): Promise<CheckoutResult>;

  getPaymentState(provider_payment_id: string): Promise<ProviderPaymentState>;

  /** `amount_minor` null = the full amount. */
  refund(
    provider_payment_id: string,
    amount_minor: number | null,
    idempotency_key: string
  ): Promise<RefundResult>;

  /**
   * Verifies the signature and extracts what changed. Returns null for
   * event types we don't act on. Throws on a bad signature.
   */
  parseWebhook(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>
  ): Promise<ParsedWebhook | null>;
}

export class PaymentProviderError extends Error {
  constructor(
    message: string,
    readonly raw?: unknown
  ) {
    super(message);
  }
}

export class WebhookSignatureError extends Error {}
