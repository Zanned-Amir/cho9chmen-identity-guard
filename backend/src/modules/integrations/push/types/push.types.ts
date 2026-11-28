/**
 * Registry of concrete push gateways this app knows how to talk to.
 * Mirrors SMS_PROVIDERS (integrations/sms/types/sms.types.ts) on purpose —
 * same factory/strategy shape, just for push instead of an SMS gateway.
 *
 * To add a provider: add its key here, add a matching case to
 * PushProviderFactory's strategy map, and write a
 * `service/<name>.service.ts` implementing PushProviderStrategy. Nothing
 * else in the app needs to change — PushService/PushWorker/callers all
 * talk to the generic interface below. Going straight to FCM/APNs later
 * is exactly that shape of change.
 */
export const PUSH_PROVIDERS = {
  EXPO: 'expo',
} as const;

export type PushProvider = (typeof PUSH_PROVIDERS)[keyof typeof PUSH_PROVIDERS];

/** Only one gateway is wired up today — same reasoning as
 * DEFAULT_SMS_PROVIDER. */
export const DEFAULT_PUSH_PROVIDER: PushProvider = PUSH_PROVIDERS.EXPO;

/** Device platforms the staff app registers from. `web` exists because
 * Expo tokens can come from an Expo web build too; nothing sends to it
 * today, but storing the real value beats coercing it to android/ios. */
export const PUSH_DEVICE_PLATFORMS = {
  IOS: 'ios',
  ANDROID: 'android',
  WEB: 'web',
} as const;

export type PushDevicePlatform =
  (typeof PUSH_DEVICE_PLATFORMS)[keyof typeof PUSH_DEVICE_PLATFORMS];

export const PUSH_TICKET_STATUSES = {
  OK: 'ok',
  ERROR: 'error',
} as const;

export type PushTicketStatus =
  (typeof PUSH_TICKET_STATUSES)[keyof typeof PUSH_TICKET_STATUSES];

/**
 * Provider-agnostic send request — every adapter translates this into its
 * own gateway's real API call. `tokens` are opaque to everything above the
 * adapter: they are ExpoPushTokens today and would be FCM registration ids
 * under a different provider, and no caller should care which.
 */
export interface SendPushInput {
  tokens: string[];
  title: string;
  body: string;
  /** Delivered to the app as the notification's `data` payload — this is
   * what lets a tapped notification deep-link to the order or product it
   * is about, instead of just opening the app on its home screen. */
  data?: Record<string, unknown>;
  /** Optional caller-supplied reference (e.g. `order.shipped:42`), echoed
   * back in logs so a failed send is traceable to what triggered it. */
  reference?: string;
}

/** One gateway result per token, in the same order as `tokens` went in. */
export interface PushTicket {
  token: string;
  status: PushTicketStatus;
  providerTicketId?: string;
  error?: string;
  /** True when the gateway says this token is permanently dead (uninstalled
   * app, revoked registration). PushWorker deactivates those rather than
   * retrying them forever — the one piece of ticket detail that has to
   * survive the adapter boundary, so it is normalized here rather than
   * left for a caller to sniff out of `raw`. */
  isUnregistered?: boolean;
}

export interface SendPushResult {
  tickets: PushTicket[];
  raw: Record<string, any>;
}

/**
 * The adapter contract every concrete provider must implement — same role
 * as SmsProviderStrategy.
 */
export interface PushProviderStrategy {
  readonly provider: PushProvider;
  sendPush(input: SendPushInput): Promise<SendPushResult>;
}

/** Push queue name for BullMQ — mirrors SMS_QUEUE. */
export const PUSH_QUEUE = 'push_queue';

/** BullMQ job payload for PUSH_QUEUE — mirrors SmsMetadata. */
export interface PushMetadata {
  tokens: string[];
  title: string;
  body: string;
  data?: Record<string, unknown>;
  reference?: string;
  /** Explicit gateway override — omit to use DEFAULT_PUSH_PROVIDER. */
  provider?: PushProvider;
}
