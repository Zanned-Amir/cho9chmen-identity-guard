import { NotFoundException } from '@nestjs/common';
import { AppException } from 'src/common/errors/app.exception';
import { ERROR_CODE } from 'src/common/errors/error-codes';
import { type EntityManager, IsNull } from 'typeorm';
import { OrganizationRole } from '../entities/organization-role.entity';
import {
  BUILT_IN_ORGANIZATION_ROLE,
  type BuiltInOrganizationRole,
  ORGANIZATION_PERMISSIONS,
  type OrganizationPermission,
} from '../types/organization.types';

const PERMISSION_SET = new Set<string>(ORGANIZATION_PERMISSIONS);

export function isOrganizationPermission(value: string): value is OrganizationPermission {
  return PERMISSION_SET.has(value);
}

export function rolePermissions(role: OrganizationRole): Set<OrganizationPermission> {
  return new Set((role.permissions ?? []).filter(isOrganizationPermission));
}

export function isOwnerRole(role: Pick<OrganizationRole, 'name' | 'organization_id'>): boolean {
  return role.organization_id === null && role.name === BUILT_IN_ORGANIZATION_ROLE.OWNER;
}

/** Seeded from src/database/seed/data/organization-roles.json. */
export async function findBuiltInRole(manager: EntityManager, name: BuiltInOrganizationRole) {
  const role = await manager.findOne(OrganizationRole, {
    where: { name, organization_id: IsNull() },
  });
  if (!role) {
    throw new Error(
      `Default organization role "${name}" is missing — run "npm run seed:organization-roles"`
    );
  }
  return role;
}

/** A role usable in this organization: a built-in, or one of its own. */
export function findOrganizationRole(
  manager: EntityManager,
  organization_id: number,
  role_id: number
) {
  return manager.findOne(OrganizationRole, {
    where: [
      { id: role_id, organization_id },
      { id: role_id, organization_id: IsNull() },
    ],
  });
}

/**
 * Assigning a role (inviting with it, or changing someone to it) needs a
 * rank strictly above it; nobody is handed the owner role this way.
 */
export function assertMayAssignRole(actorRole: OrganizationRole, role: OrganizationRole): void {
  if (isOwnerRole(role)) {
    throw AppException.forbidden(ERROR_CODE.ORGANIZATION_OWNER_PROTECTED);
  }
  if (!isOwnerRole(actorRole) && role.rank >= actorRole.rank) {
    throw AppException.forbidden(ERROR_CODE.ORGANIZATION_MEMBER_RANK_INSUFFICIENT);
  }
}

/** A role usable in this organization, or a 404. */
export async function getAssignableRole(
  manager: EntityManager,
  organization_id: number,
  role_id: number
): Promise<OrganizationRole> {
  const role = await findOrganizationRole(manager, organization_id, role_id);
  if (!role) throw new NotFoundException('Organization role not found');
  return role;
}
