/**
 * Registry of concrete SMS gateways this app knows how to talk to. Mirrors
 * PAYMENT_PROVIDERS (payments/types/payments.types.ts) on purpose — same
 * factory/strategy shape, just for SMS instead of payment gateways.
 *
 * To add a provider: add its key here, add a matching case to
 * SmsProviderFactory's strategy map, and write a `service/<name>.service.ts`
 * implementing SmsProviderStrategy. Nothing else in the app needs to change
 * — SmsService/SmsWorker/callers all talk to the generic interface below.
 */
export const SMS_PROVIDERS = {
  TWILIO: 'twilio',
} as const;

export type SmsProvider = (typeof SMS_PROVIDERS)[keyof typeof SMS_PROVIDERS];

/** No default-provider config — only one gateway is wired up today, so this
 * is just "the provider SmsService falls back to when a caller doesn't
 * care which gateway sends it." Add SMS_DEFAULT_PROVIDER env-driven
 * resolution later if a second provider makes the choice meaningful. */
export const DEFAULT_SMS_PROVIDER: SmsProvider = SMS_PROVIDERS.TWILIO;

export const SMS_MESSAGE_STATUSES = {
  QUEUED: 'queued',
  SENT: 'sent',
  DELIVERED: 'delivered',
  FAILED: 'failed',
  UNDELIVERED: 'undelivered',
} as const;

export type SmsMessageStatus =
  (typeof SMS_MESSAGE_STATUSES)[keyof typeof SMS_MESSAGE_STATUSES];

/**
 * Generic, provider-agnostic send request — every adapter translates this
 * into its own gateway's real API call. `to` is expected in E.164 format
 * (e.g. "+21612345678"); callers are responsible for normalizing it before
 * calling in (same expectation payments places on amounts/currency).
 */
export interface SendSmsInput {
  to: string;
  body: string;
  /** Optional caller-supplied reference (e.g. an order reference), echoed
   * back in logs/errors so a failed send is traceable to what triggered it. */
  reference?: string;
}

export interface SendSmsResult {
  providerMessageId: string;
  status: SmsMessageStatus;
  raw: Record<string, any>;
}

/**
 * The adapter contract every concrete provider must implement — same role
 * as PaymentProviderStrategy. SmsProviderFactory resolves one of these by
 * provider key; everything above the factory only ever talks to this
 * interface, never to a concrete provider's own API shape.
 */
export interface SmsProviderStrategy {
  readonly provider: SmsProvider;
  sendSms(input: SendSmsInput): Promise<SendSmsResult>;
}

/** SMS queue name for BullMQ — mirrors EMAIL_QUEUE (email/types/email.types.ts).
 * Domain services inject this queue directly and `.add()` a job themselves
 * (same pattern OrdersService uses for EMAIL_QUEUE); SmsWorker consumes it
 * and calls SmsService.send(). No template/i18n scaffolding is forced here
 * the way EMAIL_TEMPLATES exists for email — which events should actually
 * send an SMS wasn't specified yet, so callers build their own short body
 * string for now. Add an SMS_TEMPLATES map the same way EMAIL_TEMPLATES
 * works if/when template consistency is worth enforcing. */
export const SMS_QUEUE = 'sms_queue';

/** BullMQ job payload for SMS_QUEUE — mirrors EmailMetadata. */
export interface SmsMetadata {
  to: string;
  body: string;
  reference?: string;
  /** Explicit gateway override — omit to use DEFAULT_SMS_PROVIDER. */
  provider?: SmsProvider;
}
