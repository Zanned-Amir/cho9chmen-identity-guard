import { ROLE_SCOPES } from 'src/modules/identity/users/types/users.types';
import { NotificationTargetType } from '../in-app/types/in-app.types';

export interface NotificationEventPayload {
  user_id: number;

  notification_id: number;

  type: NotificationTemplateType;

  data: Record<string, unknown>;

  created_at: string;
}
export const NOTIFICATION_SCOPES = ROLE_SCOPES; // Reuse role scopes as notification scopes for simplicity
export type NotificationScope = (typeof NOTIFICATION_SCOPES)[keyof typeof NOTIFICATION_SCOPES];

export const NOTIFICATION_TEMPLATES_TYPES = {
  // Auth
  AUTH_LOGIN_DETECTED: 'auth.login_detected',
  AUTH_PASSWORD_CHANGED: 'auth.password_changed',
  AUTH_M2FA_ENABLED: 'auth.m2fa_enabled',

  // System / Backoffice
  SYSTEM_ALERT: 'system.alert',
  SYSTEM_MAINTENANCE: 'system.maintenance',
  BACKOFFICE_NEW_ACTIVITY: 'backoffice.new_activity',

  // Organizations
  ORGANIZATION_INVITATION_RECEIVED: 'organization.invitation_received',
  ORGANIZATION_REQUEST_SUBMITTED: 'organization.request_submitted',
  ORGANIZATION_REQUEST_REVIEWED: 'organization.request_reviewed',

  // Billing (to the payer: the user, or the organization's owner)
  BILLING_INVOICE_ISSUED: 'billing.invoice_issued',
  BILLING_PAYMENT_SUCCEEDED: 'billing.payment_succeeded',
  BILLING_SUBSCRIPTION_EXPIRED: 'billing.subscription_expired',

  // Helpdesk
  HELPDESK_TICKET_REPLY: 'helpdesk.ticket_reply',
  HELPDESK_TICKET_RESOLVED: 'helpdesk.ticket_resolved',
  HELPDESK_TICKET_ASSIGNED: 'helpdesk.ticket_assigned',
  HELPDESK_SLA_BREACHED: 'helpdesk.sla_breached',

  // Identity Guard
  GUARD_COMPANY_IMITATION: 'guard.company_imitation',
  GUARD_DOMAINS_TO_REVIEW: 'guard.domains_to_review',
  GUARD_FAKE_REPORTED: 'guard.fake_reported',
  GUARD_COMPANY_REQUEST: 'guard.company_request',
  GUARD_COMPANY_NOTICE: 'guard.company_notice',
  GUARD_MEMBER_PROTECTED: 'guard.member_protected',

  // Add your own domain events here, then a NotificationPayloadMap entry
  // below and (optionally) a NOTIFICATION_TYPE_SCOPES routing entry.
} as const;

export const NOTIFICATION_CHANNELS = {
  IN_APP: 'in_app',
  EMAIL: 'email',
  SMS: 'sms',
  /** Mobile push to the staff app (mobile/staff). Delivered through
   * PUSH_QUEUE/PushWorker (integrations/push) exactly the way SMS goes
   * through SMS_QUEUE — see the PUSH case in NotificationService.notify. */
  PUSH: 'push',
} as const;

export type NotificationChannel =
  (typeof NOTIFICATION_CHANNELS)[keyof typeof NOTIFICATION_CHANNELS];

/**
 * Notification queue name for BullMQ
 */
export const NOTIFICATION_QUEUE = 'notification_queue';

export type NotificationPayloadMap = {
  /** To the company's console admins: a page copying its login was stopped (no employee data). */
  [NOTIFICATION_TEMPLATES_TYPES.GUARD_COMPANY_IMITATION]: {
    organization_id: number;
    fake_domain: string;
    imitated_domain: string;
    detections: number;
    is_test: boolean;
    /** What employees saw on the fake page. */
    action: 'block' | 'warn';
  };

  /** To one member only: their own browser just stopped a fake page. Never sent to admins. */
  [NOTIFICATION_TEMPLATES_TYPES.GUARD_MEMBER_PROTECTED]: {
    fake_domain: string;
    imitated_brand: string | null;
    action: 'block' | 'warn';
  };

  /** To a company's members' phones: a test, or the company switched between block and warn. */
  [NOTIFICATION_TEMPLATES_TYPES.GUARD_COMPANY_NOTICE]: {
    organization_name: string;
    kind: 'test' | 'mode_block' | 'mode_warn';
  };

  /** To our team: a company declared login domains that need an ownership check. */
  [NOTIFICATION_TEMPLATES_TYPES.GUARD_DOMAINS_TO_REVIEW]: {
    organization_name: string;
    domains: string[];
  };

  /** To our team: users report a page as fake (counts only). */
  [NOTIFICATION_TEMPLATES_TYPES.GUARD_FAKE_REPORTED]: {
    domain: string;
    reports: number;
  };

  /** To our team: a company asked for an account (public form). */
  [NOTIFICATION_TEMPLATES_TYPES.GUARD_COMPANY_REQUEST]: {
    company_name: string;
  };

  [NOTIFICATION_TEMPLATES_TYPES.AUTH_LOGIN_DETECTED]: {
    ip_address: string;
    device?: string;
    logged_in_at: string;
  };

  [NOTIFICATION_TEMPLATES_TYPES.AUTH_PASSWORD_CHANGED]: {
    changed_at: string;
  };

  [NOTIFICATION_TEMPLATES_TYPES.AUTH_M2FA_ENABLED]: {
    enabled_at: string;
  };

  [NOTIFICATION_TEMPLATES_TYPES.SYSTEM_ALERT]: {
    level: 'info' | 'warning' | 'critical';
    message: string;
  };

  [NOTIFICATION_TEMPLATES_TYPES.SYSTEM_MAINTENANCE]: {
    starts_at: string;
    ends_at?: string;
    message: string;
  };

  [NOTIFICATION_TEMPLATES_TYPES.BACKOFFICE_NEW_ACTIVITY]: {
    actor_name: string;
    action: string;
    entity_type: string;
    entity_id: number;
  };

  /** To an invitee who already has an account. */
  [NOTIFICATION_TEMPLATES_TYPES.ORGANIZATION_INVITATION_RECEIVED]: {
    invitation_id: number;
    organization_id: number;
    organization_name: string;
    inviter_name: string;
    role_label: string;
  };

  /** To the backoffice: a request is waiting for review. */
  [NOTIFICATION_TEMPLATES_TYPES.ORGANIZATION_REQUEST_SUBMITTED]: {
    request_id: number;
    organization_name: string;
    requester_name: string;
  };

  /** To the requester: approved (with the new organization) or rejected. */
  [NOTIFICATION_TEMPLATES_TYPES.ORGANIZATION_REQUEST_REVIEWED]: {
    request_id: number;
    organization_name: string;
    status: 'approved' | 'rejected';
    organization_id: number | null;
    review_note: string | null;
  };

  /** A renewal (or backoffice) invoice to pay. Amounts in minor units. */
  [NOTIFICATION_TEMPLATES_TYPES.BILLING_INVOICE_ISSUED]: {
    invoice_id: number;
    number: string;
    total_minor: number;
    currency: string;
    due_at: string | null;
  };

  [NOTIFICATION_TEMPLATES_TYPES.BILLING_PAYMENT_SUCCEEDED]: {
    invoice_id: number;
    number: string;
    total_minor: number;
    currency: string;
  };

  /** Renewal unpaid past the grace period (or first invoice never paid). */
  [NOTIFICATION_TEMPLATES_TYPES.BILLING_SUBSCRIPTION_EXPIRED]: {
    subscription_id: number;
    plan_id: number;
  };

  /** To the customer (agent replied) or the assignee (customer replied). */
  [NOTIFICATION_TEMPLATES_TYPES.HELPDESK_TICKET_REPLY]: {
    ticket_id: number;
    public_id: string;
    subject: string;
    from: 'agent' | 'customer';
  };

  [NOTIFICATION_TEMPLATES_TYPES.HELPDESK_TICKET_RESOLVED]: {
    ticket_id: number;
    public_id: string;
    subject: string;
  };

  [NOTIFICATION_TEMPLATES_TYPES.HELPDESK_TICKET_ASSIGNED]: {
    ticket_id: number;
    public_id: string;
    subject: string;
    priority: string;
  };

  /** To the assignee, or the team's leads when unassigned. */
  [NOTIFICATION_TEMPLATES_TYPES.HELPDESK_SLA_BREACHED]: {
    ticket_id: number;
    public_id: string;
    subject: string;
    priority: string;
    kind: 'first_response' | 'resolution';
  };
};

export type NotificationTemplateType = keyof NotificationPayloadMap;

export interface BaseNotifyInput {
  channel: NotificationChannel;
  recipient_user_ids?: number[];
  roles?: string[];
  scopes?: NotificationScope[];
  target_type?: NotificationTargetType;
}

export type NotifyInput<T extends NotificationTemplateType = NotificationTemplateType> =
  BaseNotifyInput & {
    type: T;
    data: NotificationPayloadMap[T];
  };

/**
 * Which slice of the backoffice each notification is actually for.
 *
 * NotificationService.notify() narrows the broad `backoffice` scope
 * through this map, so routing lives in one place instead of at each call
 * site. A type that isn't listed keeps the broadcast behaviour (system
 * alerts and maintenance genuinely are everyone's business).
 *
 * Who receives what is role data, not code: add a scope to ROLE_SCOPES
 * (e.g. 'backoffice:billing'), give it to roles in roles.json, and map
 * your event type to it here.
 */
export const NOTIFICATION_TYPE_SCOPES: Partial<
  Record<NotificationTemplateType, NotificationScope[]>
> = {};
