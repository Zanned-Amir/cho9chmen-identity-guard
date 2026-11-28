export const SESSION_REVOC_R = {
  manual_logout: 'manual_logout',
  all_device_logout: 'all_device_logout',
  password_change: 'password_change',
  admin_revocation: 'admin_revocation',
  suspicious_activity: 'suspicious_activity',
  password_reset: 'password_reset',
  email_change: 'email_change',
  user_request: 'user_request',
  system_cleanup: 'system_cleanup',
} as const;

export type SessionRevokeReason =
  (typeof SESSION_REVOC_R)[keyof typeof SESSION_REVOC_R];

// tracking session from where user logged in (e.g. web, mobile, etc.) for better insights and potential future features like device-based session management
export const SESSION_SCOPE = {
  BACKOFFICE: 'backoffice',
  STOREFRONT: 'storefront',
} as const;

export type SessionScope = (typeof SESSION_SCOPE)[keyof typeof SESSION_SCOPE];
