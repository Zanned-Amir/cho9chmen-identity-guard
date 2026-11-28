/**
 * What a Journal d'activité entry says happened, as a stable English code.
 *
 * Stored instead of a sentence so the backoffice translates it into the
 * reader's language (frontend locales, `activityLog.messages.<code>`).
 * Values the sentence needs (a count, a reason, role names) go in
 * `metadata.params`, never into the code itself.
 */
export const ACTIVITY_LOG_MESSAGE = {
  // Trash and bulk actions — generic codes for your own domain modules
  moved_to_trash: 'moved_to_trash',
  restored_from_trash: 'restored_from_trash',
  deleted_permanently: 'deleted_permanently',
  created_in_bulk: 'created_in_bulk',
  updated_in_bulk: 'updated_in_bulk',
  imported_in_bulk: 'imported_in_bulk',
  status_changed_in_bulk: 'status_changed_in_bulk',
  reordered: 'reordered',

  // Accounts and sessions
  avatar_changed: 'avatar_changed',
  avatar_removed: 'avatar_removed',
  customer_invited: 'customer_invited',
  account_restored: 'account_restored',
  account_deleted_permanently: 'account_deleted_permanently',
  account_suspended: 'account_suspended',
  roles_changed: 'roles_changed',
  password_reset_forced: 'password_reset_forced',
  password_reset_by_admin: 'password_reset_by_admin',
  session_revoked: 'session_revoked',
  session_reactivated: 'session_reactivated',
  user_sessions_revoked: 'user_sessions_revoked',
  all_sessions_revoked: 'all_sessions_revoked',
  all_sessions_deleted: 'all_sessions_deleted',

  // Platform
  general_settings_updated: 'general_settings_updated',
  security_settings_updated: 'security_settings_updated',
  sending_channels_updated: 'sending_channels_updated',
  maintenance_enabled: 'maintenance_enabled',
  maintenance_disabled: 'maintenance_disabled',
  maintenance_backoffice_extended: 'maintenance_backoffice_extended',
  maintenance_backoffice_restricted: 'maintenance_backoffice_restricted',
  app_logo_changed: 'app_logo_changed',
  app_logo_removed: 'app_logo_removed',
  api_key_created: 'api_key_created',
  api_key_updated: 'api_key_updated',
  api_key_enabled: 'api_key_enabled',
  api_key_disabled: 'api_key_disabled',
  api_key_rotated: 'api_key_rotated',
  api_key_revoked: 'api_key_revoked',
  api_key_deleted: 'api_key_deleted',

  // Organizations
  organization_ownership_transferred: 'organization_ownership_transferred',
  organization_request_approved: 'organization_request_approved',
  organization_request_rejected: 'organization_request_rejected',

  // Billing
  invoice_issued: 'invoice_issued',
  invoice_voided: 'invoice_voided',
  payment_refunded: 'payment_refunded',
  subscription_canceled: 'subscription_canceled',

  // Helpdesk
  ticket_assigned: 'ticket_assigned',
  tickets_merged: 'tickets_merged',
} as const;

export type ActivityLogMessage =
  (typeof ACTIVITY_LOG_MESSAGE)[keyof typeof ACTIVITY_LOG_MESSAGE];
