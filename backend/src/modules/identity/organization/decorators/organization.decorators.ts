import { type ExecutionContext, SetMetadata, createParamDecorator } from '@nestjs/common';
import type { OrganizationMember } from '../entities/organization-member.entity';
import type { Organization } from '../entities/organization.entity';
import type { OrganizationPermission } from '../types/organization.types';

export const ORGANIZATION_PERMISSIONS_KEY = 'organization_permissions';

/** Header that selects the organization an org-scoped request acts on. */
export const ORGANIZATION_HEADER = 'x-organization-id';

/**
 * Marks a route as acting inside the organization named by the
 * `x-organization-id` header. OrganizationGuard (run by GlobalGuard)
 * resolves it, requires an active membership, and checks each permission
 * against the member's organization role — not their global role, which
 * @Permissions keeps checking as usual.
 *
 * With no permissions, an active membership is enough.
 */
export const OrganizationPermissions = (...permissions: OrganizationPermission[]) =>
  SetMetadata(ORGANIZATION_PERMISSIONS_KEY, permissions);

/** The caller's membership and the permissions it resolves to. */
export interface OrganizationActor {
  member: OrganizationMember;
  permissions: ReadonlySet<OrganizationPermission>;
}

export interface OrganizationRequestContext extends OrganizationActor {
  organization: Organization;
}

export const getOrganizationContext = (context: ExecutionContext): OrganizationRequestContext => {
  const orgContext = context.switchToHttp().getRequest().organizationContext;
  if (!orgContext) {
    // Only reachable when a handler forgets @OrganizationPermissions.
    throw new Error('No organization context: add @OrganizationPermissions() to this route');
  }
  return orgContext;
};

/** The organization resolved by OrganizationGuard. */
export const CurrentOrganization = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => getOrganizationContext(context).organization
);

/** The caller's own membership in the current organization. */
export const CurrentMembership = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => getOrganizationContext(context).member
);

/** Membership + effective permissions, for checks against another member. */
export const CurrentOrganizationActor = createParamDecorator(
  (_data: unknown, context: ExecutionContext): OrganizationActor => {
    const { member, permissions } = getOrganizationContext(context);
    return { member, permissions };
  }
);
