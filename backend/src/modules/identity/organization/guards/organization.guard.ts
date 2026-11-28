import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { AppException } from 'src/common/errors/app.exception';
import { ERROR_CODE } from 'src/common/errors/error-codes';
import type { User } from 'src/modules/identity/users/entities/user.entity';
import { Repository } from 'typeorm';
import {
  ORGANIZATION_HEADER,
  ORGANIZATION_PERMISSIONS_KEY,
  type OrganizationRequestContext,
} from '../decorators/organization.decorators';
import { OrganizationMember } from '../entities/organization-member.entity';
import {
  ORGANIZATION_MEMBER_STATUS,
  ORGANIZATION_STATUS,
  type OrganizationPermission,
} from '../types/organization.types';
import { isOwnerRole, rolePermissions } from '../utils/organization-roles';

/**
 * Resolves the organization for routes marked @OrganizationPermissions.
 * Runs from GlobalGuard after AuthorizationGuard, so request.user is set
 * and the account itself has already passed its own checks.
 */
@Injectable()
export class OrganizationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectRepository(OrganizationMember)
    private readonly memberRepository: Repository<OrganizationMember>
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<OrganizationPermission[] | undefined>(
      ORGANIZATION_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()]
    );
    if (required === undefined) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user as User | undefined;

    const organizationId = Number(request.headers[ORGANIZATION_HEADER]);
    if (!Number.isSafeInteger(organizationId) || organizationId <= 0) {
      throw AppException.badRequest(ERROR_CODE.ORGANIZATION_ID_REQUIRED);
    }

    // Membership, organization and role in one query.
    const member = user
      ? await this.memberRepository.findOne({
          where: { organization_id: organizationId, user_id: user.id },
          relations: ['organization', 'role'],
        })
      : null;

    // Same refusal for "no such organization" and "not a member", so ids
    // can't be probed for existence.
    if (!member?.organization) {
      throw AppException.forbidden(ERROR_CODE.ORGANIZATION_ACCESS_DENIED);
    }

    const { organization } = member;
    if (organization.status !== ORGANIZATION_STATUS.ACTIVE) {
      throw AppException.forbidden(ERROR_CODE.ORGANIZATION_INACTIVE, {
        status: organization.status,
      });
    }

    if (member.status !== ORGANIZATION_MEMBER_STATUS.ACTIVE) {
      throw AppException.forbidden(ERROR_CODE.ORGANIZATION_MEMBERSHIP_INACTIVE, {
        status: member.status,
      });
    }

    const permissions = rolePermissions(member.role);

    if (!isOwnerRole(member.role)) {
      const missing = required.find((p) => !permissions.has(p));
      if (missing) {
        throw AppException.forbidden(ERROR_CODE.ORGANIZATION_PERMISSION_DENIED, {
          permission: missing,
        });
      }
    }

    request.organizationContext = {
      organization,
      member,
      permissions,
    } satisfies OrganizationRequestContext;

    return true;
  }
}
