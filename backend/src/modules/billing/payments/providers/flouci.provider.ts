import * as crypto from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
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

/** Webhooks older than this are refused (replay protection). */
const SIGNATURE_TOLERANCE_SECONDS = 5 * 60;
const REQUEST_TIMEOUT_MS = 15_000;

const STATUS_MAP: Record<string, ProviderPaymentState['status']> = {
  SUCCESS: 'succeeded',
  PENDING: 'pending',
  PREAUTH_SUCCESS: 'pending',
  EXPIRED: 'expired',
  FAILURE: 'failed',
  SYSTEM_FAILURE: 'failed',
};

/**
 * Flouci (TND), API v2 — https://docs.flouci.com/api-reference.
 * Auth is `Bearer <public>:<private>`; amounts are in millimes, which is
 * exactly our TND minor unit. Webhooks use version 2 (signed JSON POST),
 * and their content is never trusted alone: the status always comes from
 * verify_payment.
 */
@Injectable()
export class FlouciProvider implements PaymentProvider {
  readonly name = PAYMENT_PROVIDER.FLOUCI;
  /** refund_payment takes only a payment_id. */
  readonly supportsPartialRefund = false;

  private readonly logger = new Logger(FlouciProvider.name);

  constructor(private readonly configService: ConfigService) {}

  isEnabled(): boolean {
    return this.configService.get<boolean>('FLOUCI_ENABLED') === true;
  }

  async createCheckout(input: CreateCheckoutInput): Promise<CheckoutResult> {
    const data = await this.request('POST', '/api/v2/generate_payment', {
      amount: String(input.amount_minor),
      success_link: input.success_url,
      fail_link: input.cancel_url,
      webhook: input.webhook_url,
      webhook_version: 2,
      developer_tracking_id: input.reference,
      session_timeout_secs: this.configService.get<number>('FLOUCI_SESSION_TIMEOUT_SECS') ?? 1200,
      accept_card: true,
    });

    const result = data.result as { success?: boolean; payment_id?: string; link?: string };
    if (!result?.success || !result.payment_id || !result.link) {
      throw new PaymentProviderError('Flouci did not create the payment', data);
    }
    return { provider_payment_id: result.payment_id, checkout_url: result.link, raw: data };
  }

  async getPaymentState(provider_payment_id: string): Promise<ProviderPaymentState> {
    const data = await this.request(
      'GET',
      `/api/v2/verify_payment/${encodeURIComponent(provider_payment_id)}`
    );
    const result = data.result as { status?: string; amount?: number } | undefined;
    if (!data.success || !result?.status) {
      throw new PaymentProviderError('Flouci could not verify the payment', data);
    }
    return {
      status: STATUS_MAP[result.status] ?? 'failed',
      amount_minor: typeof result.amount === 'number' ? result.amount : null,
      raw: data,
    };
  }

  async refund(provider_payment_id: string, amount_minor: number | null): Promise<RefundResult> {
    if (amount_minor !== null) {
      throw new PaymentProviderError('Flouci only supports full refunds');
    }
    const data = await this.request('POST', '/api/v2/refund_payment', {
      payment_id: provider_payment_id,
    });
    const result = data.result as { refund_id?: string; status?: string } | undefined;
    if (data.status !== 'success' || !result?.refund_id) {
      throw new PaymentProviderError('Flouci refused the refund', data);
    }
    return { refund_id: result.refund_id, raw: data };
  }

  /**
   * X-Flouci-Signature: "t=<unix>,v1=<hex>", where v1 is
   * HMAC-SHA256(private key, `${t}.${raw body}`).
   */
  async parseWebhook(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>
  ): Promise<ParsedWebhook | null> {
    const header = headers['x-flouci-signature'];
    const signature = Array.isArray(header) ? header[0] : header;
    const parts = Object.fromEntries(
      (signature ?? '').split(',').map((p) => p.trim().split('=') as [string, string])
    );
    const t = Number(parts.t);
    if (!parts.v1 || !Number.isFinite(t)) {
      throw new WebhookSignatureError('Missing or malformed X-Flouci-Signature');
    }
    if (Math.abs(Date.now() / 1000 - t) > SIGNATURE_TOLERANCE_SECONDS) {
      throw new WebhookSignatureError('Flouci webhook timestamp outside tolerance');
    }

    const expected = crypto
      .createHmac('sha256', this.privateKey())
      .update(`${parts.t}.`)
      .update(rawBody)
      .digest('hex');
    const a = Buffer.from(expected, 'hex');
    const b = Buffer.from(parts.v1, 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new WebhookSignatureError('Invalid Flouci webhook signature');
    }

    const body = JSON.parse(rawBody.toString('utf8')) as {
      event_id?: string;
      payment_id?: string;
    };
    if (!body.event_id || !body.payment_id) return null;
    return { event_id: body.event_id, provider_payment_id: body.payment_id };
  }

  private privateKey(): string {
    return this.configService.getOrThrow<string>('FLOUCI_PRIVATE_KEY');
  }

  private async request(
    method: 'GET' | 'POST',
    path: string,
    body?: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    const baseUrl = this.configService.getOrThrow<string>('FLOUCI_API_URL').replace(/\/$/, '');
    const auth = `${this.configService.getOrThrow<string>('FLOUCI_PUBLIC_KEY')}:${this.privateKey()}`;

    let response: Response;
    try {
      response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: { Authorization: `Bearer ${auth}`, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      this.logger.error(`Flouci ${method} ${path} failed: ${(error as Error).message}`);
      throw new PaymentProviderError('Flouci is unreachable');
    }

    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      this.logger.warn(`Flouci ${method} ${path} → ${response.status}`);
      throw new PaymentProviderError(`Flouci answered ${response.status}`, data);
    }
    return data;
  }
}
