/** Who pays: a person, or an organization (identity/organization). */
export const PAYER_TYPE = {
  USER: 'user',
  ORGANIZATION: 'organization',
} as const;

export type PayerType = (typeof PAYER_TYPE)[keyof typeof PAYER_TYPE];

export interface Payer {
  type: PayerType;
  id: number;
}

/**
 * Supported currencies and their minor-unit exponent. Every amount in
 * billing is an integer in minor units (`*_minor`): millimes for TND,
 * cents for USD/EUR — no floating point, no rounding drift, and the same
 * unit both providers use on the wire.
 */
export const CURRENCY_EXPONENT = {
  TND: 3,
  USD: 2,
  EUR: 2,
} as const;

export type Currency = keyof typeof CURRENCY_EXPONENT;

export const CURRENCIES = Object.keys(CURRENCY_EXPONENT) as Currency[];

/** "12.500" for 12500 TND minor units — for display and emails only. */
export function formatMinor(amount_minor: number, currency: Currency): string {
  const exponent = CURRENCY_EXPONENT[currency];
  return (amount_minor / 10 ** exponent).toFixed(exponent);
}

export const PAYMENT_PROVIDER = {
  FLOUCI: 'flouci',
  STRIPE: 'stripe',
} as const;

export type PaymentProviderName = (typeof PAYMENT_PROVIDER)[keyof typeof PAYMENT_PROVIDER];

/** Which currencies each provider can charge. */
export const PROVIDER_CURRENCIES: Record<PaymentProviderName, readonly Currency[]> = {
  flouci: ['TND'],
  stripe: ['USD', 'EUR'],
};

export const INVOICE_STATUS = {
  /** Built but not yet payable (manual invoices before issuing). */
  DRAFT: 'draft',
  /** Issued and waiting for payment. */
  OPEN: 'open',
  PAID: 'paid',
  /** Cancelled before payment; never payable again. */
  VOID: 'void',
  /** Paid, then fully refunded. */
  REFUNDED: 'refunded',
} as const;

export type InvoiceStatus = (typeof INVOICE_STATUS)[keyof typeof INVOICE_STATUS];

export const PAYMENT_STATUS = {
  PENDING: 'pending',
  SUCCEEDED: 'succeeded',
  FAILED: 'failed',
  EXPIRED: 'expired',
  CANCELLED: 'cancelled',
  PARTIALLY_REFUNDED: 'partially_refunded',
  REFUNDED: 'refunded',
} as const;

export type PaymentStatus = (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS];

/**
 * Allowed moves. Statuses only go forward, so a late or replayed webhook
 * can never turn a paid payment back into a failed one. failed/expired →
 * succeeded stays allowed: a late success is real money and must count.
 */
export const PAYMENT_TRANSITIONS: Record<PaymentStatus, readonly PaymentStatus[]> = {
  pending: ['succeeded', 'failed', 'expired', 'cancelled'],
  failed: ['succeeded'],
  expired: ['succeeded'],
  cancelled: ['succeeded'],
  succeeded: ['partially_refunded', 'refunded'],
  partially_refunded: ['partially_refunded', 'refunded'],
  refunded: [],
};

export const SUBSCRIPTION_STATUS = {
  /** Created, first invoice not paid yet. */
  INCOMPLETE: 'incomplete',
  TRIALING: 'trialing',
  ACTIVE: 'active',
  /** Renewal invoice unpaid; still has access until the grace period ends. */
  PAST_DUE: 'past_due',
  /** Ended by the payer (at period end) or the backoffice. */
  CANCELED: 'canceled',
  /** Never paid (incomplete) or renewal unpaid past the grace period. */
  EXPIRED: 'expired',
} as const;

export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUS)[keyof typeof SUBSCRIPTION_STATUS];

/** Statuses that count as "has a subscription" — one per payer at a time. */
export const LIVE_SUBSCRIPTION_STATUSES: readonly SubscriptionStatus[] = [
  'incomplete',
  'trialing',
  'active',
  'past_due',
];

/** Statuses whose plan features are granted. */
export const ENTITLED_SUBSCRIPTION_STATUSES: readonly SubscriptionStatus[] = [
  'trialing',
  'active',
  'past_due',
];

export const PLAN_INTERVAL = {
  MONTH: 'month',
  YEAR: 'year',
} as const;

export type PlanInterval = (typeof PLAN_INTERVAL)[keyof typeof PLAN_INTERVAL];

export function addInterval(date: Date, interval: PlanInterval, count = 1): Date {
  const next = new Date(date);
  if (interval === PLAN_INTERVAL.YEAR) next.setUTCFullYear(next.getUTCFullYear() + count);
  else next.setUTCMonth(next.getUTCMonth() + count);
  return next;
}

/** Plan features: on/off flags and numeric limits, e.g. { api_access: true, max_members: 10 }. */
export type PlanFeatures = Record<string, boolean | number>;

/** Events emitted for other modules (EventEmitter2). */
export const BILLING_EVENTS = {
  INVOICE_PAID: 'billing.invoice.paid',
  SUBSCRIPTION_ACTIVATED: 'billing.subscription.activated',
  SUBSCRIPTION_ENDED: 'billing.subscription.ended',
} as const;
