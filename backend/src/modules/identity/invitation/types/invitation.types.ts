/**
 * What an invitation grants access to. Only organizations today; the
 * target_type/target_id pair leaves room for others without a new table.
 */
export const INVITATION_TARGET_TYPES = {
  ORGANIZATION: 'organization',
} as const;

export type InvitationTargetType =
  (typeof INVITATION_TARGET_TYPES)[keyof typeof INVITATION_TARGET_TYPES];

export const INVITATION_STATUS = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  DECLINED: 'declined',
  REVOKED: 'revoked',
  EXPIRED: 'expired',
} as const;

export type InvitationStatus = (typeof INVITATION_STATUS)[keyof typeof INVITATION_STATUS];

export const DEFAULT_INVITATION_EXPIRY_DAYS = 7;
export const MAX_INVITATION_EXPIRY_DAYS = 30;
