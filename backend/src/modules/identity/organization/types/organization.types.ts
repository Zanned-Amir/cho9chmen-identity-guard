import type { Action, Resource } from 'src/modules/identity/auth/types/auth.types';

/**
 * What an organization stands for in the app, paired with `type_id` (the
 * id of that entity). A marketplace adds `SELLER: 'seller'` and links each
 * seller's organization with `type_id = seller.id`; `default` is a plain
 * workspace with nothing behind it.
 */
export const ORGANIZATION_TYPE = {
  DEFAULT: 'default',
} as const;

export type OrganizationType = (typeof ORGANIZATION_TYPE)[keyof typeof ORGANIZATION_TYPE];

export const ORGANIZATION_STATUS = {
  ACTIVE: 'active',
  SUSPENDED: 'suspended',
  ARCHIVED: 'archived',
} as const;

export type OrganizationStatus = (typeof ORGANIZATION_STATUS)[keyof typeof ORGANIZATION_STATUS];

/**
 * A member row exists only once someone has joined — pending invitations
 * live in `invitations`. REMOVED and LEFT rows are also soft-deleted, so a
 * later invitation restores the same row.
 */
export const ORGANIZATION_MEMBER_STATUS = {
  ACTIVE: 'active',
  SUSPENDED: 'suspended',
  REMOVED: 'removed',
  LEFT: 'left',
} as const;

export type OrganizationMemberStatus =
  (typeof ORGANIZATION_MEMBER_STATUS)[keyof typeof ORGANIZATION_MEMBER_STATUS];

export type OrganizationPermissionString = `${Resource}:${Action}`;

/** Every permission that exists inside an organization. */
export const ORGANIZATION_PERMISSIONS = [
  'organization:read',
  'organization:update',

  'organization_config:read',
  'organization_config:update',

  'organization_member:read',
  'organization_member:update',
  'organization_member:delete',

  'organization_invitation:read',
  'organization_invitation:create',
  'organization_invitation:delete',

  'organization_role:read',
  'organization_role:create',
  'organization_role:update',
  'organization_role:delete',

  'organization_activity:read',

  // The organization's invoices and subscription.
  'organization_billing:read',
  'organization_billing:update',

  // The organization's support tickets (helpdesk).
  'organization_support:read',
  'organization_support:create',

  // Shared scans and dashboard (read/create); simulations (update).
  'organization_security:read',
  'organization_security:create',
  'organization_security:update',
] as const satisfies readonly OrganizationPermissionString[];

export type OrganizationPermission = (typeof ORGANIZATION_PERMISSIONS)[number];

/** Names of the roles every organization has; see organization-roles.ts. */
export const BUILT_IN_ORGANIZATION_ROLE = {
  OWNER: 'owner',
  ADMIN: 'admin',
  MEMBER: 'member',
} as const;

export type BuiltInOrganizationRole =
  (typeof BUILT_IN_ORGANIZATION_ROLE)[keyof typeof BUILT_IN_ORGANIZATION_ROLE];

/** The owner's rank; every other role, custom ones included, sits below. */
export const OWNER_ROLE_RANK = 100;

export const ORGANIZATION_REQUEST_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
} as const;

export type OrganizationRequestStatus =
  (typeof ORGANIZATION_REQUEST_STATUS)[keyof typeof ORGANIZATION_REQUEST_STATUS];
