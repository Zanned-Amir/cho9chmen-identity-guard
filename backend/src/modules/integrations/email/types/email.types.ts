export type LanguageCode = 'en' | 'fr' | 'ar' | 'tn';

export interface BaseEmailContext {
  lang: LanguageCode;
  username: string;
  expiryTime?: Date;
}

export interface WelcomeEmailContext extends BaseEmailContext {
  activationLink?: string;
}

/**
 * Email verification context (link based)
 */
export interface VerificationEmailContext extends BaseEmailContext {
  verificationLink: string;
}

/**
 *  Email verification context (otp based)
 */
export interface VerificationOTPEmailContext extends BaseEmailContext {
  otpCode: string;
}

/**
 * Password reset email context (link based)
 */
export interface PasswordResetEmailContext extends BaseEmailContext {
  resetLink: string;
}

/**
 *   Password reset email context (otp based)
 */

export interface PasswordResetOTPEmailContext extends BaseEmailContext {
  otpCode: string;
}

export interface PasswordChangedEmailContext extends BaseEmailContext {
  changedAt?: string; // ISO timestamp or formatted date
}

/**
 * New device login alert context (sent for backoffice logins from a
 * device_fingerprint never seen before for this user, when
 * app_config.alert_on_new_device is enabled)
 */
export interface NewDeviceLoginEmailContext extends BaseEmailContext {
  deviceType?: string;
  ipAddress?: string;
  loginAt?: string; // ISO timestamp
}

/**
 * Change email confirmation context (link based)
 */
export interface ChangeEmailEmailContext extends BaseEmailContext {
  firstName: string;
  newEmail: string;
  confirmationLink: string;
}

export interface EmailChangedEmailContext extends BaseEmailContext {
  firstName: string;
  previousEmail: string;
  newEmail: string;
  changeDate: string; // formatted date
  accountSettingsLink: string;
}

export interface M2FAOTPEmailContext extends BaseEmailContext {
  firstName: string;
  otp: string;
}

export interface TelegramOTPEmailContext {
  lang?: LanguageCode;
  username?: string;
  otp: string;
}

/**
 * User created email context - sent when admin creates a new user
 */
export interface UserCreatedEmailContext extends BaseEmailContext {
  email: string;
  temporaryPassword: string;
  loginLink: string;
}

/**
 * Password reset by admin context - sent when an admin resets a member's
 * password with auto-generation (UsersService.resetUserPassword). Distinct
 * from UserCreatedEmailContext/passwordChanged: this is neither "welcome,
 * your account was created" nor a self-service "you changed your own
 * password" notification — it tells an *existing* member their password
 * was reset by an administrator and gives them the new temporary one.
 */
export interface PasswordResetByAdminEmailContext extends BaseEmailContext {
  email: string;
  temporaryPassword: string;
  loginLink: string;
}

/**
 * Invite backoffice email context - sent when an admin invites a new backoffice user
 */

export interface InviteBackofficeEmailContext extends BaseEmailContext {
  email: string;
  invitationLink: string;
}

/**
 * Invite user email context - sent when an admin invites a new user
 */
export interface InviteUserEmailContext extends BaseEmailContext {
  email: string;
  invitationLink: string;
}

export interface HelpdeskTicketReplyEmailContext extends BaseEmailContext {
  ticketNumber: string;
  subject: string;
  agentName: string;
  replyExcerpt: string;
  ticketLink: string;
}

export interface HelpdeskTicketResolvedEmailContext extends BaseEmailContext {
  ticketNumber: string;
  subject: string;
  ticketLink: string;
  reopenDays: number;
}

export interface OrganizationInvitationEmailContext extends BaseEmailContext {
  organizationName: string;
  inviterName: string;
  invitationLink: string;
}

/** Identity Guard: a page imitating the company's login was blocked (counts only, no employee). */
export interface GuardCompanyAlertEmailContext extends BaseEmailContext {
  organizationName: string;
  fakeDomain: string;
  imitatedDomain: string;
  blockCount: number;
  firstSeenAt: string;
  consoleLink: string;
  isTest: boolean;
}

/** Identity Guard: the company's enrollment code, sent to a member by the console. */
export interface GuardEnrollmentCodeEmailContext extends BaseEmailContext {
  organizationName: string;
  enrollmentCode: string;
  installLink: string;
}

/**
 * Union type for all email contexts
 */
export type EmailContext =
  | WelcomeEmailContext
  | VerificationEmailContext
  | PasswordResetEmailContext
  | PasswordResetOTPEmailContext
  | PasswordChangedEmailContext
  | NewDeviceLoginEmailContext
  | VerificationOTPEmailContext
  | ChangeEmailEmailContext
  | EmailChangedEmailContext
  | M2FAOTPEmailContext
  | UserCreatedEmailContext
  | PasswordResetByAdminEmailContext
  | InviteBackofficeEmailContext
  | InviteUserEmailContext
  | OrganizationInvitationEmailContext
  | HelpdeskTicketReplyEmailContext
  | HelpdeskTicketResolvedEmailContext
  | TelegramOTPEmailContext
  | GuardCompanyAlertEmailContext
  | GuardEnrollmentCodeEmailContext;

export const EMAIL_TEMPLATES = {
  welcome: 'welcome',
  passwordReset: 'password-reset',
  passwordResetOTP: 'password-reset-otp',
  passwordChanged: 'password-changed',
  newDeviceLogin: 'new-device-login',
  verification: 'verification',
  verificationOTP: 'verification-otp',
  changeEmail: 'change-email',
  emailChanged: 'email-changed',
  m2faOTP: 'm2fa-otp',
  userCreated: 'user-created',
  passwordResetByAdmin: 'password-reset-by-admin',
  inviteBackoffice: 'invite-backoffice',
  inviteUser: 'invite-user',
  organizationInvitation: 'organization-invitation',
  helpdeskTicketReply: 'helpdesk-ticket-reply',
  helpdeskTicketResolved: 'helpdesk-ticket-resolved',
  telegramOtp: 'telegram-otp',
  guardCompanyAlert: 'guard-company-alert',
  guardEnrollmentCode: 'guard-enrollment-code',
} as const;

/**
 * Account-security/lifecycle templates that always send, regardless of
 * AppConfig.email_notifications_enabled (see EmailWorker.process) —
 * blocking password reset, OTP, verification, or a security alert like
 * "new device login" would lock people out of their own accounts, which
 * is the opposite of what a "pause notifications for maintenance" switch
 * is for. Every other template (domain events, marketing, internal admin
 * alerts) is a real notification and gated normally.
 *
 * Typed against EmailTemplateType, declared further down this same file —
 * a type-only reference, so the earlier position here doesn't matter.
 */
export const EMAIL_TEMPLATES_ALWAYS_SENT: ReadonlySet<EmailTemplateType> = new Set<EmailTemplateType>([
  EMAIL_TEMPLATES.welcome,
  EMAIL_TEMPLATES.passwordReset,
  EMAIL_TEMPLATES.passwordResetOTP,
  EMAIL_TEMPLATES.passwordChanged,
  EMAIL_TEMPLATES.newDeviceLogin,
  EMAIL_TEMPLATES.verification,
  EMAIL_TEMPLATES.verificationOTP,
  EMAIL_TEMPLATES.changeEmail,
  EMAIL_TEMPLATES.emailChanged,
  EMAIL_TEMPLATES.m2faOTP,
  EMAIL_TEMPLATES.userCreated,
  EMAIL_TEMPLATES.passwordResetByAdmin,
  EMAIL_TEMPLATES.inviteBackoffice,
  EMAIL_TEMPLATES.inviteUser,
  EMAIL_TEMPLATES.organizationInvitation,
  EMAIL_TEMPLATES.telegramOtp,
]);

export const EMAIL_SUBJECTS = {
  welcome: 'subjects.welcome',
  passwordReset: 'subjects.password_reset',
  passwordResetOTP: 'subjects.password_reset_otp',
  passwordChanged: 'subjects.password_changed',
  newDeviceLogin: 'subjects.new_device_login',
  verification: 'subjects.verification',
  verificationOTP: 'subjects.verification_otp',
  changeEmail: 'subjects.change_email',
  emailChanged: 'subjects.email_changed',
  m2faOTP: 'subjects.m2fa_otp',
  userCreated: 'subjects.user_created',
  passwordResetByAdmin: 'subjects.password_reset_by_admin',
  inviteBackoffice: 'subjects.invite_backoffice',
  inviteUser: 'subjects.invite_user',
  organizationInvitation: 'subjects.organization_invitation',
  helpdeskTicketReply: 'subjects.helpdesk_ticket_reply',
  helpdeskTicketResolved: 'subjects.helpdesk_ticket_resolved',
  telegramOtp: 'subjects.telegram_otp',
  guardCompanyAlert: 'subjects.guard_company_alert',
  guardEnrollmentCode: 'subjects.guard_enrollment_code',
} as const;

export const TEMPLATE_SUBJECT_MAP: Record<EmailTemplateType, string> = {
  [EMAIL_TEMPLATES.telegramOtp]: EMAIL_SUBJECTS.telegramOtp,
  [EMAIL_TEMPLATES.guardCompanyAlert]: EMAIL_SUBJECTS.guardCompanyAlert,
  [EMAIL_TEMPLATES.guardEnrollmentCode]: EMAIL_SUBJECTS.guardEnrollmentCode,
  [EMAIL_TEMPLATES.welcome]: EMAIL_SUBJECTS.welcome,
  [EMAIL_TEMPLATES.passwordReset]: EMAIL_SUBJECTS.passwordReset,
  [EMAIL_TEMPLATES.passwordResetOTP]: EMAIL_SUBJECTS.passwordResetOTP,
  [EMAIL_TEMPLATES.passwordChanged]: EMAIL_SUBJECTS.passwordChanged,
  [EMAIL_TEMPLATES.newDeviceLogin]: EMAIL_SUBJECTS.newDeviceLogin,
  [EMAIL_TEMPLATES.verification]: EMAIL_SUBJECTS.verification,
  [EMAIL_TEMPLATES.verificationOTP]: EMAIL_SUBJECTS.verificationOTP,
  [EMAIL_TEMPLATES.changeEmail]: EMAIL_SUBJECTS.changeEmail,
  [EMAIL_TEMPLATES.emailChanged]: EMAIL_SUBJECTS.emailChanged,
  [EMAIL_TEMPLATES.userCreated]: EMAIL_SUBJECTS.userCreated,
  [EMAIL_TEMPLATES.passwordResetByAdmin]: EMAIL_SUBJECTS.passwordResetByAdmin,
  [EMAIL_TEMPLATES.m2faOTP]: EMAIL_SUBJECTS.m2faOTP,
  [EMAIL_TEMPLATES.inviteBackoffice]: EMAIL_SUBJECTS.inviteBackoffice,
  [EMAIL_TEMPLATES.inviteUser]: EMAIL_SUBJECTS.inviteUser,
  [EMAIL_TEMPLATES.organizationInvitation]: EMAIL_SUBJECTS.organizationInvitation,
  [EMAIL_TEMPLATES.helpdeskTicketReply]: EMAIL_SUBJECTS.helpdeskTicketReply,
  [EMAIL_TEMPLATES.helpdeskTicketResolved]: EMAIL_SUBJECTS.helpdeskTicketResolved,
};

export type EmailTemplateType = (typeof EMAIL_TEMPLATES)[keyof typeof EMAIL_TEMPLATES];

export const EMAIL_QUEUE = 'email_queue';

export const EMAIL_TEMPLATES_DATA = {
  [EMAIL_TEMPLATES.welcome]: {} as WelcomeEmailContext,
  [EMAIL_TEMPLATES.passwordReset]: {} as PasswordResetEmailContext,
  [EMAIL_TEMPLATES.passwordResetOTP]: {} as PasswordResetOTPEmailContext,
  [EMAIL_TEMPLATES.passwordChanged]: {} as PasswordChangedEmailContext,
  [EMAIL_TEMPLATES.newDeviceLogin]: {} as NewDeviceLoginEmailContext,
  [EMAIL_TEMPLATES.verification]: {} as VerificationEmailContext,
  [EMAIL_TEMPLATES.verificationOTP]: {} as VerificationOTPEmailContext,
  [EMAIL_TEMPLATES.changeEmail]: {} as ChangeEmailEmailContext,
  [EMAIL_TEMPLATES.emailChanged]: {} as EmailChangedEmailContext,
  [EMAIL_TEMPLATES.m2faOTP]: {} as M2FAOTPEmailContext,
  [EMAIL_TEMPLATES.userCreated]: {} as UserCreatedEmailContext,
  [EMAIL_TEMPLATES.passwordResetByAdmin]: {} as PasswordResetByAdminEmailContext,
  [EMAIL_TEMPLATES.inviteBackoffice]: {} as InviteBackofficeEmailContext,
  [EMAIL_TEMPLATES.inviteUser]: {} as InviteUserEmailContext,
  [EMAIL_TEMPLATES.organizationInvitation]: {} as OrganizationInvitationEmailContext,
  [EMAIL_TEMPLATES.helpdeskTicketReply]: {} as HelpdeskTicketReplyEmailContext,
  [EMAIL_TEMPLATES.helpdeskTicketResolved]: {} as HelpdeskTicketResolvedEmailContext,
  [EMAIL_TEMPLATES.telegramOtp]: {} as TelegramOTPEmailContext,
};

export interface EmailMetadata {
  template: EmailTemplateType;
  to: string;
  subject: string;
  context: EmailContext;
}
