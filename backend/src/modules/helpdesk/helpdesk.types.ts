/**
 * Ticket lifecycle. Escalation and reopening are events, not statuses:
 * an escalated ticket is still being worked on, a reopened one is open.
 *
 *   new ─► open ─► in_progress ─► resolved ─► closed
 *            ▲  ▲       │             │          │
 *            │  └── pending_customer ◄┘(reply)   │
 *            └────────── reopen ─────────────────┘
 */
export const TICKET_STATUS = {
  NEW: 'new',
  OPEN: 'open',
  IN_PROGRESS: 'in_progress',
  /** Waiting on the customer; SLA clocks are paused. */
  PENDING_CUSTOMER: 'pending_customer',
  RESOLVED: 'resolved',
  CLOSED: 'closed',
} as const;

export type TicketStatus = (typeof TICKET_STATUS)[keyof typeof TICKET_STATUS];

export const UNRESOLVED_STATUSES: readonly TicketStatus[] = [
  'new',
  'open',
  'in_progress',
  'pending_customer',
];

export const STATUS_TRANSITIONS: Record<TicketStatus, readonly TicketStatus[]> = {
  new: ['open', 'in_progress', 'pending_customer', 'resolved', 'closed'],
  open: ['in_progress', 'pending_customer', 'resolved', 'closed'],
  in_progress: ['open', 'pending_customer', 'resolved', 'closed'],
  pending_customer: ['open', 'in_progress', 'resolved', 'closed'],
  resolved: ['open', 'closed'],
  closed: ['open'],
};

export const TICKET_PRIORITY = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  URGENT: 'urgent',
} as const;

export type TicketPriority = (typeof TICKET_PRIORITY)[keyof typeof TICKET_PRIORITY];

export const TICKET_CATEGORY = {
  GENERAL: 'general',
  BILLING: 'billing',
  ACCOUNT: 'account',
  TECHNICAL: 'technical',
  FEATURE_REQUEST: 'feature_request',
  OTHER: 'other',
} as const;

export type TicketCategory = (typeof TICKET_CATEGORY)[keyof typeof TICKET_CATEGORY];

/**
 * Where a new ticket goes: its starting priority and the team (by slug,
 * from teams.json). A missing team falls back to DEFAULT_SUPPORT_TEAM.
 */
export const CATEGORY_ROUTING: Record<TicketCategory, { priority: TicketPriority; team: string }> =
  {
    general: { priority: 'medium', team: 'support' },
    billing: { priority: 'high', team: 'finance-support' },
    account: { priority: 'high', team: 'support' },
    technical: { priority: 'medium', team: 'technical-support' },
    feature_request: { priority: 'low', team: 'support' },
    other: { priority: 'low', team: 'support' },
  };

export const DEFAULT_SUPPORT_TEAM = 'support';

export const TICKET_CHANNEL = {
  WEB: 'web',
  EMAIL: 'email',
  CHAT: 'chat',
  PHONE: 'phone',
  BACKOFFICE: 'backoffice',
} as const;

export type TicketChannel = (typeof TICKET_CHANNEL)[keyof typeof TICKET_CHANNEL];

export const ACTOR_TYPE = {
  CUSTOMER: 'customer',
  AGENT: 'agent',
  SYSTEM: 'system',
} as const;

export type ActorType = (typeof ACTOR_TYPE)[keyof typeof ACTOR_TYPE];

/** One immutable row per meaningful change: the ticket's timeline. */
export const TICKET_EVENT = {
  CREATED: 'created',
  STATUS_CHANGED: 'status_changed',
  PRIORITY_CHANGED: 'priority_changed',
  CATEGORY_CHANGED: 'category_changed',
  ASSIGNED: 'assigned',
  UNASSIGNED: 'unassigned',
  TEAM_CHANGED: 'team_changed',
  ESCALATED: 'escalated',
  REOPENED: 'reopened',
  MESSAGE_ADDED: 'message_added',
  NOTE_ADDED: 'note_added',
  FIRST_RESPONSE: 'first_response',
  SLA_BREACHED: 'sla_breached',
  MERGED: 'merged',
  TAGS_CHANGED: 'tags_changed',
} as const;

export type TicketEventType = (typeof TICKET_EVENT)[keyof typeof TICKET_EVENT];

export const SLA_KIND = {
  FIRST_RESPONSE: 'first_response',
  RESOLUTION: 'resolution',
} as const;

export const MAX_ATTACHMENTS = 5;
/** Authors may fix a message for this long. */
export const MESSAGE_EDIT_WINDOW_MS = 15 * 60 * 1000;
