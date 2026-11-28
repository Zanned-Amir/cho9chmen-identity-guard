import { Injectable, Logger, NotFoundException, type OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { AppException } from 'src/common/errors/app.exception';
import { ERROR_CODE } from 'src/common/errors/error-codes';
import { Invitation } from 'src/modules/identity/invitation/entities/invitation.entity';
import { INVITATION_STATUS } from 'src/modules/identity/invitation/types/invitation.types';
import { DataSource, In, IsNull, Repository } from 'typeorm';
import { OrganizationActivityService } from './activity/organization-activity.service';
import { ORGANIZATION_ACTIVITY_ACTION } from './activity/organization-activity.types';
import type { OrganizationActor } from './decorators/organization.decorators';
import type { CreateOrganizationRoleDto, UpdateOrganizationRoleDto } from './dto/organization.dto';
import { OrganizationMember } from './entities/organization-member.entity';
import { OrganizationRole } from './entities/organization-role.entity';
import {
  BUILT_IN_ORGANIZATION_ROLE,
  type OrganizationPermission,
} from './types/organization.types';
import { findBuiltInRole, isOrganizationPermission, isOwnerRole } from './utils/organization-roles';

@Injectable()
export class OrganizationRoleService implements OnApplicationBootstrap {
  private readonly logger = new Logger(OrganizationRoleService.name);

  constructor(
    @InjectRepository(OrganizationRole)
    private readonly roleRepository: Repository<OrganizationRole>,
    private readonly dataSource: DataSource,
    private readonly activityService: OrganizationActivityService
  ) {}

  /**
   * The defaults come from the seed (organization-roles.json). Say so
   * loudly at boot rather than on someone's first "create organization".
   */
  async onApplicationBootstrap() {
    const present = await this.roleRepository.find({
      where: { organization_id: IsNull(), name: In(Object.values(BUILT_IN_ORGANIZATION_ROLE)) },
      select: ['name'],
    });
    const missing = Object.values(BUILT_IN_ORGANIZATION_ROLE).filter(
      (name) => !present.some((r) => r.name === name)
    );
    if (missing.length) {
      this.logger.error(
        `Default organization roles missing: ${missing.join(', ')} — run "npm run seed:organization-roles"`
      );
    }
  }

  /** Built-ins first, then the organization's own, highest rank first. */
  getRoles(organization_id: number) {
    return this.roleRepository.find({
      where: [{ organization_id: IsNull() }, { organization_id }],
      order: { rank: 'DESC', name: 'ASC' },
    });
  }

  async createRole(
    organization_id: number,
    actor: OrganizationActor,
    dto: CreateOrganizationRoleDto
  ) {
    this.assertMayGrant(actor, dto.rank, dto.permissions);
    await this.assertNameFree(organization_id, dto.name);

    const role = await this.roleRepository.save(
      this.roleRepository.create({
        organization_id,
        name: dto.name,
        label: dto.label,
        description: dto.description ?? null,
        permissions: dto.permissions,
        rank: dto.rank,
        is_system: false,
      })
    );
    this.activityService.record({
      organization_id,
      action: ORGANIZATION_ACTIVITY_ACTION.role_created,
      actor_id: actor.member.user_id,
      metadata: {
        role_id: role.id,
        name: role.name,
        rank: role.rank,
        permissions: role.permissions,
      },
    });
    return role;
  }

  async updateRole(
    organization_id: number,
    actor: OrganizationActor,
    role_id: number,
    dto: UpdateOrganizationRoleDto
  ) {
    const role = await this.getOwnRole(organization_id, role_id, actor);
    this.assertMayGrant(actor, dto.rank ?? role.rank, dto.permissions ?? role.permissions);
    if (dto.name && dto.name !== role.name) await this.assertNameFree(organization_id, dto.name);

    const before = { name: role.name, rank: role.rank, permissions: role.permissions };
    for (const [key, value] of Object.entries(dto)) {
      if (value !== undefined) Object.assign(role, { [key]: value });
    }
    const saved = await this.roleRepository.save(role);
    this.activityService.record({
      organization_id,
      action: ORGANIZATION_ACTIVITY_ACTION.role_updated,
      actor_id: actor.member.user_id,
      metadata: {
        role_id,
        before,
        after: { name: saved.name, rank: saved.rank, permissions: saved.permissions },
      },
    });
    return saved;
  }

  async deleteRole(organization_id: number, actor: OrganizationActor, role_id: number) {
    const role = await this.getOwnRole(organization_id, role_id, actor);

    const [members, invitations] = await Promise.all([
      this.dataSource.getRepository(OrganizationMember).count({ where: { role_id } }),
      this.dataSource
        .getRepository(Invitation)
        .count({ where: { role_id, status: INVITATION_STATUS.PENDING } }),
    ]);
    if (members || invitations) {
      throw AppException.conflict(ERROR_CODE.ORGANIZATION_ROLE_IN_USE, { members, invitations });
    }

    // Soft-deleted (removed/left) members still point at it; move them to
    // the default so the FK holds if they're ever invited back.
    await this.dataSource.transaction(async (manager) => {
      const member = await findBuiltInRole(manager, BUILT_IN_ORGANIZATION_ROLE.MEMBER);
      await manager.update(OrganizationMember, { role_id }, { role_id: member.id });
      await manager.delete(OrganizationRole, { id: role.id });
    });
    this.activityService.record({
      organization_id,
      action: ORGANIZATION_ACTIVITY_ACTION.role_deleted,
      actor_id: actor.member.user_id,
      metadata: { role_id, name: role.name },
    });
    return { deleted: true };
  }

  /** A custom role of this organization, ranked below the actor. */
  private async getOwnRole(organization_id: number, role_id: number, actor: OrganizationActor) {
    const role = await this.roleRepository.findOne({
      where: [
        { id: role_id, organization_id },
        { id: role_id, organization_id: IsNull() },
      ],
    });
    if (!role) throw new NotFoundException('Organization role not found');
    if (role.is_system) throw AppException.forbidden(ERROR_CODE.ORGANIZATION_ROLE_PROTECTED);
    if (!isOwnerRole(actor.member.role) && role.rank >= actor.member.role.rank) {
      throw AppException.forbidden(ERROR_CODE.ORGANIZATION_MEMBER_RANK_INSUFFICIENT);
    }
    return role;
  }

  /** Below the actor's rank, and nothing they don't hold themselves. */
  private assertMayGrant(actor: OrganizationActor, rank: number, permissions: readonly string[]) {
    const invalid = permissions.filter((p) => !isOrganizationPermission(p));
    if (invalid.length) {
      throw AppException.badRequest(ERROR_CODE.ORGANIZATION_INVALID_PERMISSIONS, {
        permissions: invalid,
      });
    }
    if (isOwnerRole(actor.member.role)) return;

    if (rank >= actor.member.role.rank) {
      throw AppException.forbidden(ERROR_CODE.ORGANIZATION_MEMBER_RANK_INSUFFICIENT);
    }
    const notHeld = permissions.find((p) => !actor.permissions.has(p as OrganizationPermission));
    if (notHeld) {
      throw AppException.forbidden(ERROR_CODE.ORGANIZATION_PERMISSION_DENIED, {
        permission: notHeld,
      });
    }
  }

  private async assertNameFree(organization_id: number, name: string) {
    const taken = await this.roleRepository.findOne({
      where: [
        { organization_id, name },
        { organization_id: IsNull(), name },
      ],
      select: ['id'],
    });
    if (taken) throw AppException.conflict(ERROR_CODE.ORGANIZATION_ROLE_NAME_TAKEN, { name });
  }
}
