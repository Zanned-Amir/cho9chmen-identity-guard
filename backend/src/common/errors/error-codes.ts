/**
 * Stable, machine-readable identifiers for the refusals a client is
 * expected to explain to a human.
 *
 * The backend speaks English — every message, log line and comment in it
 * does — but its clients may speak other languages. Rather than
 * having services build French sentences (which puts UI copy in the API,
 * and hard-codes one language into a response that a second client, a
 * mobile app or a partner integration would also receive), a refusal
 * carries three things: an English message, this code, and the values
 * that make the case specific. The client matches on the code and writes
 * the sentence in whatever language it renders in.
 *
 * That is also why the messages below are *constant*: no interpolation,
 * no names spliced in. Everything variable travels in `params`, so a
 * client can put a count where its own language wants it rather than where
 * English happened to put it. The English text remains the fallback for
 * anything without a translation, and it is what shows up in the logs.
 *
 * Codes are contract. Renaming one silently degrades every client that
 * matched on it to the English fallback, so treat them as append-only.
 */
export const ERROR_CODE = {
  // ─── Access ────────────────────────────────────────────────────────────
  PRE_PROD_ACCESS_RESTRICTED: 'PRE_PROD_ACCESS_RESTRICTED',
  TURNSTILE_VERIFICATION_FAILED: 'TURNSTILE_VERIFICATION_FAILED',
  TURNSTILE_SECRET_NOT_CONFIGURED: 'TURNSTILE_SECRET_NOT_CONFIGURED',

  // ─── Partner API ───────────────────────────────────────────────────────
  API_KEY_MISSING: 'API_KEY_MISSING',
  API_KEY_INVALID: 'API_KEY_INVALID',
  API_KEY_DISABLED: 'API_KEY_DISABLED',
  API_KEY_REVOKED: 'API_KEY_REVOKED',
  API_KEY_EXPIRED: 'API_KEY_EXPIRED',
  API_KEY_IP_NOT_ALLOWED: 'API_KEY_IP_NOT_ALLOWED',
  API_KEY_SCOPE_FORBIDDEN: 'API_KEY_SCOPE_FORBIDDEN',
  API_KEY_ROUTE_NOT_CONFIGURED: 'API_KEY_ROUTE_NOT_CONFIGURED',
  API_KEY_RATE_LIMIT_EXCEEDED: 'API_KEY_RATE_LIMIT_EXCEEDED',
  API_KEY_INVALID_PERMISSION: 'API_KEY_INVALID_PERMISSION',

  // ─── Sign in and account state ─────────────────────────────────────────
  ACCOUNT_SUSPENDED: 'ACCOUNT_SUSPENDED',
  ACCOUNT_DELETED: 'ACCOUNT_DELETED',
  LOGIN_SCOPE_BACKOFFICE_DENIED: 'LOGIN_SCOPE_BACKOFFICE_DENIED',
  LOGIN_SCOPE_CUSTOMER_DENIED: 'LOGIN_SCOPE_CUSTOMER_DENIED',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  SESSION_EXPIRED: 'SESSION_EXPIRED',
  SESSION_REFRESH_NOT_ALLOWED: 'SESSION_REFRESH_NOT_ALLOWED',
  REFRESH_TOKEN_INVALID: 'REFRESH_TOKEN_INVALID',
  REFRESH_TOKEN_REUSED: 'REFRESH_TOKEN_REUSED',

  // ─── Passwords, invitations and verification ───────────────────────────
  PASSWORD_MUST_DIFFER: 'PASSWORD_MUST_DIFFER',
  PASSWORD_RESET_TOKEN_INVALID: 'PASSWORD_RESET_TOKEN_INVALID',
  PASSWORD_RESET_TOKEN_EXPIRED: 'PASSWORD_RESET_TOKEN_EXPIRED',
  PASSWORD_RESET_OTP_INVALID: 'PASSWORD_RESET_OTP_INVALID',
  PASSWORD_RESET_OTP_EXPIRED: 'PASSWORD_RESET_OTP_EXPIRED',
  INVITATION_LINK_INVALID: 'INVITATION_LINK_INVALID',
  INVITATION_LINK_EXPIRED: 'INVITATION_LINK_EXPIRED',
  EMAIL_ALREADY_VERIFIED: 'EMAIL_ALREADY_VERIFIED',
  EMAIL_VERIFICATION_TOKEN_INVALID: 'EMAIL_VERIFICATION_TOKEN_INVALID',
  EMAIL_VERIFICATION_OTP_INVALID: 'EMAIL_VERIFICATION_OTP_INVALID',
  EMAIL_VERIFICATION_OTP_EXPIRED: 'EMAIL_VERIFICATION_OTP_EXPIRED',
  EMAIL_CHANGE_SAME_ADDRESS: 'EMAIL_CHANGE_SAME_ADDRESS',
  EMAIL_ALREADY_IN_USE: 'EMAIL_ALREADY_IN_USE',

  // ─── Two-factor authentication ─────────────────────────────────────────
  TWO_FACTOR_NOT_ENABLED: 'TWO_FACTOR_NOT_ENABLED',
  TWO_FACTOR_ALREADY_ENABLED: 'TWO_FACTOR_ALREADY_ENABLED',
  TWO_FACTOR_ALREADY_DISABLED: 'TWO_FACTOR_ALREADY_DISABLED',
  TWO_FACTOR_METHOD_UNSUPPORTED: 'TWO_FACTOR_METHOD_UNSUPPORTED',
  TWO_FACTOR_AUTHENTICATOR_NOT_SET_UP: 'TWO_FACTOR_AUTHENTICATOR_NOT_SET_UP',
  TWO_FACTOR_CODE_INVALID: 'TWO_FACTOR_CODE_INVALID',
  TWO_FACTOR_OTP_INVALID: 'TWO_FACTOR_OTP_INVALID',
  TWO_FACTOR_OTP_EXPIRED: 'TWO_FACTOR_OTP_EXPIRED',
  TWO_FACTOR_TOO_MANY_ATTEMPTS: 'TWO_FACTOR_TOO_MANY_ATTEMPTS',

  // ─── Access token ──────────────────────────────────────────────────────
  ACCESS_TOKEN_EXPIRED: 'ACCESS_TOKEN_EXPIRED',
  ACCESS_TOKEN_INVALID: 'ACCESS_TOKEN_INVALID',
  ACCESS_TOKEN_NOT_ACTIVE: 'ACCESS_TOKEN_NOT_ACTIVE',
  ACCESS_TOKEN_MISSING: 'ACCESS_TOKEN_MISSING',
  AUTHENTICATION_FAILED: 'AUTHENTICATION_FAILED',
  TWO_FACTOR_REQUIRED: 'TWO_FACTOR_REQUIRED',

  // ─── Organizations and invitations ─────────────────────────────────────
  ORGANIZATION_ID_REQUIRED: 'ORGANIZATION_ID_REQUIRED',
  ORGANIZATION_ACCESS_DENIED: 'ORGANIZATION_ACCESS_DENIED',
  ORGANIZATION_INACTIVE: 'ORGANIZATION_INACTIVE',
  ORGANIZATION_MEMBERSHIP_INACTIVE: 'ORGANIZATION_MEMBERSHIP_INACTIVE',
  ORGANIZATION_PERMISSION_DENIED: 'ORGANIZATION_PERMISSION_DENIED',
  ORGANIZATION_SLUG_TAKEN: 'ORGANIZATION_SLUG_TAKEN',
  ORGANIZATION_NAME_TAKEN: 'ORGANIZATION_NAME_TAKEN',
  ORGANIZATION_OWNER_PROTECTED: 'ORGANIZATION_OWNER_PROTECTED',
  ORGANIZATION_MEMBER_RANK_INSUFFICIENT: 'ORGANIZATION_MEMBER_RANK_INSUFFICIENT',
  ORGANIZATION_ALREADY_MEMBER: 'ORGANIZATION_ALREADY_MEMBER',
  ORGANIZATION_INVALID_PERMISSIONS: 'ORGANIZATION_INVALID_PERMISSIONS',
  ORGANIZATION_ROLE_NAME_TAKEN: 'ORGANIZATION_ROLE_NAME_TAKEN',
  ORGANIZATION_ROLE_PROTECTED: 'ORGANIZATION_ROLE_PROTECTED',
  ORGANIZATION_ROLE_IN_USE: 'ORGANIZATION_ROLE_IN_USE',
  ORGANIZATION_TYPE_LINK_TAKEN: 'ORGANIZATION_TYPE_LINK_TAKEN',
  ORGANIZATION_REQUEST_ALREADY_PENDING: 'ORGANIZATION_REQUEST_ALREADY_PENDING',
  ORGANIZATION_REQUEST_ALREADY_REVIEWED: 'ORGANIZATION_REQUEST_ALREADY_REVIEWED',
  ORGANIZATION_PASSWORD_INVALID: 'ORGANIZATION_PASSWORD_INVALID',
  ORGANIZATION_NEW_OWNER_NOT_MEMBER: 'ORGANIZATION_NEW_OWNER_NOT_MEMBER',
  INVITATION_ALREADY_PENDING: 'INVITATION_ALREADY_PENDING',
  INVITATION_ALREADY_RESOLVED: 'INVITATION_ALREADY_RESOLVED',
  INVITATION_EMAIL_MISMATCH: 'INVITATION_EMAIL_MISMATCH',

  // ─── Billing ───────────────────────────────────────────────────────────
  PAYMENT_PROVIDER_UNAVAILABLE: 'PAYMENT_PROVIDER_UNAVAILABLE',
  PAYMENT_CURRENCY_NOT_SUPPORTED: 'PAYMENT_CURRENCY_NOT_SUPPORTED',
  PAYMENT_PROVIDER_ERROR: 'PAYMENT_PROVIDER_ERROR',
  INVOICE_NOT_PAYABLE: 'INVOICE_NOT_PAYABLE',
  INVOICE_NOT_VOIDABLE: 'INVOICE_NOT_VOIDABLE',
  REFUND_NOT_ALLOWED: 'REFUND_NOT_ALLOWED',
  REFUND_AMOUNT_INVALID: 'REFUND_AMOUNT_INVALID',
  PARTIAL_REFUND_NOT_SUPPORTED: 'PARTIAL_REFUND_NOT_SUPPORTED',
  PLAN_CODE_TAKEN: 'PLAN_CODE_TAKEN',
  PLAN_NOT_AVAILABLE: 'PLAN_NOT_AVAILABLE',
  PLAN_PRICE_NOT_AVAILABLE: 'PLAN_PRICE_NOT_AVAILABLE',
  PLAN_IN_USE: 'PLAN_IN_USE',
  SUBSCRIPTION_ALREADY_EXISTS: 'SUBSCRIPTION_ALREADY_EXISTS',
  SUBSCRIPTION_NOT_FOUND: 'SUBSCRIPTION_NOT_FOUND',
  SUBSCRIPTION_STATE_INVALID: 'SUBSCRIPTION_STATE_INVALID',
  FEATURE_NOT_AVAILABLE: 'FEATURE_NOT_AVAILABLE',

  // ─── Helpdesk ──────────────────────────────────────────────────────────
  TICKET_LIMIT_REACHED: 'TICKET_LIMIT_REACHED',
  TICKET_CLOSED: 'TICKET_CLOSED',
  TICKET_STATUS_TRANSITION_INVALID: 'TICKET_STATUS_TRANSITION_INVALID',
  TICKET_REOPEN_WINDOW_EXPIRED: 'TICKET_REOPEN_WINDOW_EXPIRED',
  TICKET_ALREADY_ASSIGNED: 'TICKET_ALREADY_ASSIGNED',
  TICKET_NOT_ASSIGNED_TO_YOU: 'TICKET_NOT_ASSIGNED_TO_YOU',
  TICKET_MERGE_INVALID: 'TICKET_MERGE_INVALID',
  AGENT_TICKET_LIMIT_REACHED: 'AGENT_TICKET_LIMIT_REACHED',
  HELPDESK_NOT_TEAM_MEMBER: 'HELPDESK_NOT_TEAM_MEMBER',
  HELPDESK_LEAD_REQUIRED: 'HELPDESK_LEAD_REQUIRED',
  HELPDESK_ASSIGNEE_NOT_IN_TEAM: 'HELPDESK_ASSIGNEE_NOT_IN_TEAM',
  HELPDESK_TAG_EXISTS: 'HELPDESK_TAG_EXISTS',
  HELPDESK_SLA_POLICY_EXISTS: 'HELPDESK_SLA_POLICY_EXISTS',
  MESSAGE_EDIT_WINDOW_EXPIRED: 'MESSAGE_EDIT_WINDOW_EXPIRED',
} as const;

export type ErrorCode = (typeof ERROR_CODE)[keyof typeof ERROR_CODE];

/**
 * The English text for each code — constant by design (see above): the
 * blocking names and counts live in `params`, never spliced in here.
 */
export const ERROR_MESSAGES: Record<ErrorCode, string> = {







  [ERROR_CODE.PRE_PROD_ACCESS_RESTRICTED]:
    'This pre-production environment is restricted to authorised test accounts.',
  [ERROR_CODE.TURNSTILE_VERIFICATION_FAILED]:
    'Anti-bot verification is invalid or has expired. Please try again.',
  [ERROR_CODE.TURNSTILE_SECRET_NOT_CONFIGURED]:
    'Turnstile cannot be enabled because TURNSTILE_SECRET_KEY is not set on the server.',


  [ERROR_CODE.API_KEY_MISSING]:
    'An API key is required. Send it as "Authorization: Bearer <key>".',
  [ERROR_CODE.API_KEY_INVALID]: 'This API key is not valid.',
  [ERROR_CODE.API_KEY_DISABLED]:
    'This API key is currently disabled. Contact the store administrator.',
  [ERROR_CODE.API_KEY_REVOKED]:
    'This API key has been revoked and can no longer be used.',
  [ERROR_CODE.API_KEY_EXPIRED]:
    'This API key has expired and must be rotated.',
  [ERROR_CODE.API_KEY_IP_NOT_ALLOWED]:
    'This API key is not allowed to be used from this address.',
  [ERROR_CODE.API_KEY_SCOPE_FORBIDDEN]:
    'This API key does not carry the permission required for this endpoint.',
  [ERROR_CODE.API_KEY_ROUTE_NOT_CONFIGURED]:
    'This endpoint declares no partner permission and is therefore refused.',
  [ERROR_CODE.API_KEY_RATE_LIMIT_EXCEEDED]:
    'Rate limit exceeded for this API key. Retry after the indicated delay.',
  [ERROR_CODE.API_KEY_INVALID_PERMISSION]:
    'One or more requested permissions are not grantable to a partner key.',





  [ERROR_CODE.ACCOUNT_SUSPENDED]:
    'This account is suspended.',
  [ERROR_CODE.ACCOUNT_DELETED]:
    'This account has been deleted.',
  [ERROR_CODE.LOGIN_SCOPE_BACKOFFICE_DENIED]:
    'This account has no staff role and cannot sign in to the backoffice.',
  [ERROR_CODE.LOGIN_SCOPE_CUSTOMER_DENIED]:
    'This account is a staff account and cannot sign in to the storefront.',
  [ERROR_CODE.INVALID_CREDENTIALS]:
    'The e-mail address or the password is incorrect.',
  [ERROR_CODE.SESSION_EXPIRED]:
    'This session has expired.',
  [ERROR_CODE.SESSION_REFRESH_NOT_ALLOWED]:
    'The status of this account does not allow the session to be refreshed.',
  [ERROR_CODE.REFRESH_TOKEN_INVALID]:
    'This session is no longer valid.',
  [ERROR_CODE.REFRESH_TOKEN_REUSED]:
    'This session was already refreshed elsewhere.',

  [ERROR_CODE.PASSWORD_MUST_DIFFER]:
    'The new password must be different from the current one.',
  [ERROR_CODE.PASSWORD_RESET_TOKEN_INVALID]:
    'This password reset link is invalid or has already been used.',
  [ERROR_CODE.PASSWORD_RESET_TOKEN_EXPIRED]:
    'This password reset link has expired.',
  [ERROR_CODE.PASSWORD_RESET_OTP_INVALID]:
    'This reset code is invalid.',
  [ERROR_CODE.PASSWORD_RESET_OTP_EXPIRED]:
    'This reset code has expired.',
  [ERROR_CODE.INVITATION_LINK_INVALID]:
    'This invitation link is invalid or has already been used.',
  [ERROR_CODE.INVITATION_LINK_EXPIRED]:
    'This invitation link has expired.',
  [ERROR_CODE.EMAIL_ALREADY_VERIFIED]:
    'This e-mail address is already verified.',
  [ERROR_CODE.EMAIL_VERIFICATION_TOKEN_INVALID]:
    'This verification link is invalid or has expired.',
  [ERROR_CODE.EMAIL_VERIFICATION_OTP_INVALID]:
    'This verification code is invalid.',
  [ERROR_CODE.EMAIL_VERIFICATION_OTP_EXPIRED]:
    'This verification code has expired.',
  [ERROR_CODE.EMAIL_CHANGE_SAME_ADDRESS]:
    'The new e-mail address is the same as the current one.',
  [ERROR_CODE.EMAIL_ALREADY_IN_USE]:
    'This e-mail address is already used by another account.',

  [ERROR_CODE.TWO_FACTOR_NOT_ENABLED]:
    'Two-factor authentication is not enabled on this account.',
  [ERROR_CODE.TWO_FACTOR_ALREADY_ENABLED]:
    'Two-factor authentication is already enabled on this account.',
  [ERROR_CODE.TWO_FACTOR_ALREADY_DISABLED]:
    'Two-factor authentication is already disabled on this account.',
  [ERROR_CODE.TWO_FACTOR_METHOD_UNSUPPORTED]:
    'This two-factor authentication method is not supported.',
  [ERROR_CODE.TWO_FACTOR_AUTHENTICATOR_NOT_SET_UP]:
    'No authenticator app is set up on this account.',
  [ERROR_CODE.TWO_FACTOR_CODE_INVALID]:
    'This authenticator code is invalid.',
  [ERROR_CODE.TWO_FACTOR_OTP_INVALID]:
    'This code is invalid.',
  [ERROR_CODE.TWO_FACTOR_OTP_EXPIRED]:
    'This code has expired or is invalid.',
  [ERROR_CODE.TWO_FACTOR_TOO_MANY_ATTEMPTS]:
    'Too many invalid attempts. Request a new code.',

  [ERROR_CODE.ACCESS_TOKEN_EXPIRED]:
    'This session has expired. Please sign in again.',
  [ERROR_CODE.ACCESS_TOKEN_INVALID]:
    'This authentication token is not valid.',
  [ERROR_CODE.ACCESS_TOKEN_NOT_ACTIVE]:
    'This authentication token is not active yet.',
  [ERROR_CODE.ACCESS_TOKEN_MISSING]:
    'An authentication token is required for this request.',
  [ERROR_CODE.AUTHENTICATION_FAILED]:
    'Authentication failed. Sign in again to continue.',
  [ERROR_CODE.TWO_FACTOR_REQUIRED]:
    'Two-factor authentication is required for this action.',

  [ERROR_CODE.ORGANIZATION_ID_REQUIRED]:
    'Select an organization: send its id in the "x-organization-id" header.',
  [ERROR_CODE.ORGANIZATION_ACCESS_DENIED]:
    'You are not a member of this organization.',
  [ERROR_CODE.ORGANIZATION_INACTIVE]:
    'This organization is not active.',
  [ERROR_CODE.ORGANIZATION_MEMBERSHIP_INACTIVE]:
    'Your membership in this organization is not active.',
  [ERROR_CODE.ORGANIZATION_PERMISSION_DENIED]:
    'Your role in this organization does not allow this action.',
  [ERROR_CODE.ORGANIZATION_SLUG_TAKEN]:
    'An organization with this slug already exists.',
  [ERROR_CODE.ORGANIZATION_NAME_TAKEN]:
    'An organization with this name already exists.',
  [ERROR_CODE.ORGANIZATION_OWNER_PROTECTED]:
    'The organization owner cannot be changed this way. Transfer ownership first.',
  [ERROR_CODE.ORGANIZATION_MEMBER_RANK_INSUFFICIENT]:
    'You can only manage members and roles ranked below your own role.',
  [ERROR_CODE.ORGANIZATION_ALREADY_MEMBER]:
    'This person is already a member of the organization.',
  [ERROR_CODE.ORGANIZATION_INVALID_PERMISSIONS]:
    'One or more permissions are not valid organization permissions.',
  [ERROR_CODE.ORGANIZATION_ROLE_NAME_TAKEN]:
    'A role with this name already exists in the organization.',
  [ERROR_CODE.ORGANIZATION_ROLE_PROTECTED]:
    'Built-in roles cannot be changed or deleted.',
  [ERROR_CODE.ORGANIZATION_ROLE_IN_USE]:
    'This role is still assigned to members or pending invitations.',
  [ERROR_CODE.ORGANIZATION_TYPE_LINK_TAKEN]:
    'Another organization is already linked to this entity.',
  [ERROR_CODE.ORGANIZATION_REQUEST_ALREADY_PENDING]:
    'You already have an organization request waiting for review.',
  [ERROR_CODE.ORGANIZATION_REQUEST_ALREADY_REVIEWED]:
    'This organization request has already been reviewed or cancelled.',
  [ERROR_CODE.ORGANIZATION_PASSWORD_INVALID]:
    'The password is incorrect.',
  [ERROR_CODE.ORGANIZATION_NEW_OWNER_NOT_MEMBER]:
    'The new owner must be an active member of the organization.',
  [ERROR_CODE.INVITATION_ALREADY_PENDING]:
    'A pending invitation already exists for this email address.',
  [ERROR_CODE.INVITATION_ALREADY_RESOLVED]:
    'This invitation has already been accepted, declined or revoked.',
  [ERROR_CODE.INVITATION_EMAIL_MISMATCH]:
    'This invitation was sent to a different email address.',

  [ERROR_CODE.PAYMENT_PROVIDER_UNAVAILABLE]:
    'This payment method is not available.',
  [ERROR_CODE.PAYMENT_CURRENCY_NOT_SUPPORTED]:
    'This payment method cannot charge this currency.',
  [ERROR_CODE.PAYMENT_PROVIDER_ERROR]:
    'The payment provider could not process the request. Please try again.',
  [ERROR_CODE.INVOICE_NOT_PAYABLE]:
    'This invoice cannot be paid (already paid, void, or not issued).',
  [ERROR_CODE.INVOICE_NOT_VOIDABLE]:
    'Only an unpaid invoice can be voided.',
  [ERROR_CODE.REFUND_NOT_ALLOWED]:
    'This payment cannot be refunded.',
  [ERROR_CODE.REFUND_AMOUNT_INVALID]:
    'The refund amount must be positive and no more than what remains refundable.',
  [ERROR_CODE.PARTIAL_REFUND_NOT_SUPPORTED]:
    'This payment provider only supports full refunds.',
  [ERROR_CODE.PLAN_CODE_TAKEN]:
    'A plan with this code already exists.',
  [ERROR_CODE.PLAN_NOT_AVAILABLE]:
    'This plan is not available.',
  [ERROR_CODE.PLAN_PRICE_NOT_AVAILABLE]:
    'This plan has no price in that currency.',
  [ERROR_CODE.PLAN_IN_USE]:
    'This plan still has subscribers; deactivate it instead.',
  [ERROR_CODE.SUBSCRIPTION_ALREADY_EXISTS]:
    'There is already a subscription; change its plan instead.',
  [ERROR_CODE.SUBSCRIPTION_NOT_FOUND]:
    'There is no active subscription.',
  [ERROR_CODE.SUBSCRIPTION_STATE_INVALID]:
    'The subscription is not in a state that allows this.',
  [ERROR_CODE.FEATURE_NOT_AVAILABLE]:
    'Your current plan does not include this feature.',

  [ERROR_CODE.TICKET_LIMIT_REACHED]:
    'You have too many open tickets. Please wait for one to be resolved.',
  [ERROR_CODE.TICKET_CLOSED]:
    'This ticket is closed. Reopen it or open a new ticket.',
  [ERROR_CODE.TICKET_STATUS_TRANSITION_INVALID]:
    'The ticket cannot move to this status from its current one.',
  [ERROR_CODE.TICKET_REOPEN_WINDOW_EXPIRED]:
    'This ticket was closed too long ago to be reopened. Please open a new ticket.',
  [ERROR_CODE.TICKET_ALREADY_ASSIGNED]:
    'Someone already took this ticket.',
  [ERROR_CODE.TICKET_NOT_ASSIGNED_TO_YOU]:
    'This ticket is not assigned to you.',
  [ERROR_CODE.TICKET_MERGE_INVALID]:
    'These tickets cannot be merged (different customers, already merged or closed).',
  [ERROR_CODE.AGENT_TICKET_LIMIT_REACHED]:
    'Too many open tickets assigned; resolve some first.',
  [ERROR_CODE.HELPDESK_NOT_TEAM_MEMBER]:
    "You are not a member of this ticket's team.",
  [ERROR_CODE.HELPDESK_LEAD_REQUIRED]:
    'Only a team lead or a support manager can do this.',
  [ERROR_CODE.HELPDESK_ASSIGNEE_NOT_IN_TEAM]:
    "The assignee must be an active member of the ticket's team.",
  [ERROR_CODE.HELPDESK_TAG_EXISTS]:
    'A tag with this name already exists.',
  [ERROR_CODE.HELPDESK_SLA_POLICY_EXISTS]:
    'There is already a policy for this priority and team.',
  [ERROR_CODE.MESSAGE_EDIT_WINDOW_EXPIRED]:
    'Messages can only be edited shortly after being sent.',








};
