/** What can appear on an organization's timeline. */
export const ORGANIZATION_ACTIVITY_ACTION = {
  created: 'created',
  updated: 'updated',
  status_changed: 'status_changed',
  deleted: 'deleted',
  restored: 'restored',
  config_updated: 'config_updated',
  ownership_transferred: 'ownership_transferred',
  member_joined: 'member_joined',
  member_updated: 'member_updated',
  member_removed: 'member_removed',
  member_left: 'member_left',
  invitation_sent: 'invitation_sent',
  invitation_resent: 'invitation_resent',
  invitation_revoked: 'invitation_revoked',
  invitation_declined: 'invitation_declined',
  role_created: 'role_created',
  role_updated: 'role_updated',
  role_deleted: 'role_deleted',
} as const;

export type OrganizationActivityAction =
  (typeof ORGANIZATION_ACTIVITY_ACTION)[keyof typeof ORGANIZATION_ACTIVITY_ACTION];

export const DEFAULT_TIMELINE_LIMIT = 20;
export const MAX_TIMELINE_LIMIT = 100;

/** Rows deleted per statement by the retention cron. */
export const RETENTION_BATCH_SIZE = 5000;
