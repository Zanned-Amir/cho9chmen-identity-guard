// activty-log action types

export const RESSOURCE = {
  users: 'users',
  roles: 'roles',
  session: 'sessions',
  oauth_account: 'oauth_account',
  notifications: 'notifications',
  security_config: 'security_config',
  notifications_config: 'notifications_config',
  maintenance_config: 'maintenance_config',
  // Issuing and moderating the credentials outside consumers use.
  // Its own resource so granting the maintenance switch does not also
  // hand out the power to mint API keys.
  api_key: 'api_key',
  me: 'me',
  m2fa: 'm2fa',
  auth_settings: 'auth_settings',
  notification: 'notification',
  public: 'public',
  admin: 'admin',
  config: 'config',
  file: 'file',
  admin_activity_log: 'admin-activity-log',
  system_log: 'system-log',
  // Split from `users`: aggregate counts carry no individual PII.
  customer_segments: 'customer_segments',
  teams: 'teams',
  team_members: 'team_members',
  // Customer tenants. `organization*` resources are checked twice: as a
  // global role permission (create one, backoffice moderation) and as an
  // organization role permission inside one (@OrganizationPermissions).
  organization: 'organization',
  organization_config: 'organization_config',
  organization_member: 'organization_member',
  organization_invitation: 'organization_invitation',
  organization_role: 'organization_role',
  organization_request: 'organization_request',
  organization_activity: 'organization_activity',
  organization_billing: 'organization_billing',
  organization_support: 'organization_support',
  // Paying your own invoices and managing your own subscription; with
  // `admin`, the backoffice side (all invoices, payments, refunds).
  billing: 'billing',
  // Backoffice catalogue of subscription plans.
  plan: 'plan',
  // A customer's own support tickets.
  ticket: 'ticket',
  // Support staff: read/update = work tickets of your teams;
  // manage = every ticket, merging, tags and SLA policies.
  helpdesk: 'helpdesk',
  // The invitee's side: listing, accepting and declining their own.
  invitation: 'invitation',
  // Social-engineering defence. `scan` = a person's own scans;
  // `security` = backoffice threat analytics, threat feed and moderation.
  scan: 'scan',
  security: 'security',
  // An organization's shared scans, dashboard and phishing simulations.
  organization_security: 'organization_security',
} as const;

export type Resource = (typeof RESSOURCE)[keyof typeof RESSOURCE];

export const ACTION = {
  create: 'create',
  read: 'read',
  update: 'update',
  delete: 'delete',
  manage: 'manage',
  suspend: 'suspend',
  unsuspend: 'unsuspend',
  assign_role: 'assign_role',
  remove_role: 'remove_role',
  restore: 'restore',
  report: 'report',
} as const;

export type Action = (typeof ACTION)[keyof typeof ACTION];

export const ACTIVITY_LOG_ACTION = {
  login: 'login',
  logout: 'logout',
  register: 'register',
  password_change: 'password_change',
  email_change: 'email_change',
  mfa_enabled: 'mfa_enabled',
  mfa_disabled: 'mfa_disabled',
  profile_update: 'profile_update',
  settings_update: 'settings_update',
  resource_create: 'resource_create',
  resource_update: 'resource_update',
  resource_delete: 'resource_delete',
  export: 'export',
  import: 'import',
  role_change: 'role_change',
  permission_change: 'permission_change',
  failed_login: 'failed_login',
  security_alert: 'security_alert',
  member_invited: 'member_invited',
  member_removed: 'member_removed',
  member_suspended: 'member_suspended',
  member_unsuspended: 'member_unsuspended',
  role_created: 'role_created',
  role_deleted: 'role_deleted',
  session_revoked: 'session_revoked',
  sessions_revoked_bulk: 'sessions_revoked_bulk',
} as const;

export type ActivityLogAction = (typeof ACTIVITY_LOG_ACTION)[keyof typeof ACTIVITY_LOG_ACTION];

export const ActivityLog_EVENTS = {
  CREATED: 'activity-log.created',
} as const;

export type ActivityLogEvent = (typeof ActivityLog_EVENTS)[keyof typeof ActivityLog_EVENTS];

export const ACTIVITY_LOG_STATUS = {
  SUCCESS: 'success',
  FAILURE: 'failure',
  WARNING: 'warning',
} as const;

export type ActivityLogStatus = (typeof ACTIVITY_LOG_STATUS)[keyof typeof ACTIVITY_LOG_STATUS];

export const AUTH_ACTION = {
  contact_support: 'contact_support', // account suspended or banned
  new_account_setup: 'new_account_setup', // first time login actions
  inactivate_account: 'inactivate_account', // account login after being  inactive for long period
  verify_email: 'verify_email', // email verification pending
  verify_phone: 'verify_phone', // phone verification required
  reset_password: 'reset_password', // password reset required
  banned: 'banned',
  suspended: 'suspended',
  activate_account: 'activate_account', // account activation required after deactivation
  restore_account: 'restore_account', // restore soft deleted account
  reactivate_account: 'reactivate_account', // reactivate inactive/deactivated account
  enable_m2fa: 'enable_m2fa', // enable multi-factor authentication
  verify_m2fa: 'verify_m2fa', // verify multi-factor authentication code
  m2fa_setup: 'm2fa_setup', // setup multi-factor authentication
} as const;

export type AuthAction = (typeof AUTH_ACTION)[keyof typeof AUTH_ACTION];

// m2fa methods
export const M2FA_METHOD = {
  totp: 'totp',
  email_otp: 'email_otp',
  sms_otp: 'sms_otp',
  backup_code: 'backup_code',
} as const;

export type M2FAMethod = (typeof M2FA_METHOD)[keyof typeof M2FA_METHOD];

export const TOKEN_TYPE = {
  email_verification: 'email_verification',
  password_reset: 'password_reset',
  otp_password_reset: 'otp_password_reset',
  password_forced_reset: 'password_forced_reset',
  confirm_email: 'confirm_email',
  change_email: 'change_email',
  m2fa_setup: 'm2fa_setup',
  account_invitation: 'account_invitation',
} as const;
export type TokenType = (typeof TOKEN_TYPE)[keyof typeof TOKEN_TYPE];

export const Token_EXPIRATION = {
  email_verification_ms: 1000 * 60 * 60 * 24, // 24 hours
  password_reset_ms: 1000 * 60 * 60, // 1 hour
  password_forced_reset_ms: 1000 * 60 * 60, // 1 hour
} as const;

export const ROLE = {
  admin: 'admin',
  user: 'user',
} as const;

export type RoleType = (typeof ROLE)[keyof typeof ROLE];

export const RL_ACTION = {
  login_attempt: 'login_attempt',
  password_reset_request: 'password_reset_request',
  m2fa_attempt: 'm2fa_attempt',
  email_change_request: 'email_change_request',
  contact_support_request: 'contact_support_request',
  confirm_email_request: 'confirm_email_request',
  change_email_request: 'change_email_request',
} as const;

export type RateLimitAction = (typeof RL_ACTION)[keyof typeof RL_ACTION];

export const OTP_TYPE = {
  email_verification: 'email_verification',
  reset_password: 'reset_password',
} as const;

export type OtpType = (typeof OTP_TYPE)[keyof typeof OTP_TYPE];
