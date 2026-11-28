import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { type PaginateQuery, paginate } from 'nestjs-paginate';
import { AppException } from 'src/common/errors/app.exception';
import { ERROR_CODE } from 'src/common/errors/error-codes';
import { Invitation } from 'src/modules/identity/invitation/entities/invitation.entity';
import {
  INVITATION_STATUS,
  INVITATION_TARGET_TYPES,
} from 'src/modules/identity/invitation/types/invitation.types';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { DataSource, type EntityManager, In, Not, Repository } from 'typeorm';
import { OrganizationActivityService } from './activity/organization-activity.service';
import { ORGANIZATION_ACTIVITY_ACTION } from './activity/organization-activity.types';
import type { OrganizationActor } from './decorators/organization.decorators';
import type {
  AdminTransferOwnershipDto,
  AdminUpdateOrganizationDto,
  CreateOrganizationDto,
  TransferOwnershipDto,
  UpdateOrganizationConfigDto,
  UpdateOrganizationMemberDto,
} from './dto/organization.dto';
import { OrganizationConfig } from './entities/organization-config.entity';
import { OrganizationMember } from './entities/organization-member.entity';
import { Organization } from './entities/organization.entity';
import {
  adminOrganizationPaginationConfig,
  myMembershipsPaginationConfig,
  organizationMemberPaginationConfig,
} from './pagination/organization.pagination';
import {
  BUILT_IN_ORGANIZATION_ROLE,
  ORGANIZATION_MEMBER_STATUS,
  ORGANIZATION_STATUS,
  ORGANIZATION_TYPE,
  type OrganizationType,
} from './types/organization.types';
import {
  assertMayAssignRole,
  findBuiltInRole,
  getAssignableRole,
  isOwnerRole,
} from './utils/organization-roles';

/** What a non-default organization stands for (see ORGANIZATION_TYPE). */
export interface OrganizationLink {
  type: OrganizationType;
  type_id: number;
}

/** Fields whose value changed, as { field: { before, after } }. */
function diff<T extends object>(before: T, after: T, fields: (keyof T)[]) {
  const changes: Record<string, { before: unknown; after: unknown }> = {};
  for (const field of fields) {
    const a = before[field];
    const b = after[field];
    if (JSON.stringify(a ?? null) !== JSON.stringify(b ?? null)) {
      changes[field as string] = { before: a ?? null, after: b ?? null };
    }
  }
  return changes;
}

@Injectable()
export class OrganizationService {
  constructor(
    @InjectRepository(Organization)
    private readonly organizationRepository: Repository<Organization>,
    @InjectRepository(OrganizationMember)
    private readonly memberRepository: Repository<OrganizationMember>,
    @InjectRepository(OrganizationConfig)
    private readonly configRepository: Repository<OrganizationConfig>,
    private readonly dataSource: DataSource,
    private readonly activityService: OrganizationActivityService
  ) {}

  // ─── Organizations ─────────────────────────────────────────────────────

  /**
   * `link` is for server code creating the organization behind one of its
   * own entities (a seller's, a provider's); the public endpoint never
   * passes it, so users can only create `default` organizations.
   */
  async createOrganization(dto: CreateOrganizationDto, owner: User, link?: OrganizationLink) {
    await this.assertNameAndSlugFree(dto);
    if (link) await this.assertLinkFree(link);

    const organization = await this.dataSource.transaction((manager) =>
      this.insertOrganization(manager, dto, owner.id, link)
    );
    this.activityService.record({
      organization_id: organization.id,
      action: ORGANIZATION_ACTIVITY_ACTION.created,
      actor_id: owner.id,
      metadata: { type: organization.type, type_id: organization.type_id },
    });
    return organization;
  }

  /**
   * Organization + config + owner membership, in the caller's transaction
   * (createOrganization, or approving a request). Name/slug uniqueness is
   * the caller's to check first; the unique indexes catch any race.
   */
  async insertOrganization(
    manager: EntityManager,
    dto: CreateOrganizationDto,
    owner_id: number,
    link?: OrganizationLink
  ) {
    const organization = await manager.save(
      manager.create(Organization, {
        name: dto.name,
        slug: dto.slug,
        description: dto.description ?? null,
        type: link?.type ?? ORGANIZATION_TYPE.DEFAULT,
        type_id: link?.type_id ?? null,
        owner_id,
        status: ORGANIZATION_STATUS.ACTIVE,
      })
    );

    organization.config = await manager.save(
      manager.create(OrganizationConfig, {
        organization_id: organization.id,
        language: dto.language ?? 'en',
        timezone: dto.timezone ?? 'UTC',
        primary_color: dto.primary_color ?? null,
      })
    );

    const ownerRole = await findBuiltInRole(manager, BUILT_IN_ORGANIZATION_ROLE.OWNER);
    await manager.save(
      manager.create(OrganizationMember, {
        organization_id: organization.id,
        user_id: owner_id,
        role_id: ownerRole.id,
        status: ORGANIZATION_MEMBER_STATUS.ACTIVE,
        joined_at: new Date(),
      })
    );

    return organization;
  }

  /** By the owner, confirming with their password. */
  async deleteOrganization(organization: Organization, owner: User, password: string) {
    if (organization.owner_id !== owner.id) {
      throw AppException.forbidden(ERROR_CODE.ORGANIZATION_MEMBER_RANK_INSUFFICIENT);
    }
    await this.assertPassword(owner.id, password);
    await this.softDeleteOrganization(organization.id, owner.id);
    return { deleted: true };
  }

  /**
   * Soft delete: members lose access at once (OrganizationGuard no longer
   * finds it) and pending invitations are revoked, but everything stays
   * restorable — the name and slug remain reserved.
   */
  async softDeleteOrganization(organization_id: number, actor_id: number) {
    await this.dataSource.transaction(async (manager) => {
      const result = await manager.softDelete(Organization, { id: organization_id });
      if (!result.affected) throw new NotFoundException('Organization not found');
      await manager.update(
        Invitation,
        {
          target_type: INVITATION_TARGET_TYPES.ORGANIZATION,
          target_id: organization_id,
          status: INVITATION_STATUS.PENDING,
        },
        { status: INVITATION_STATUS.REVOKED, resolved_at: new Date() }
      );
    });
    this.activityService.record({
      organization_id,
      action: ORGANIZATION_ACTIVITY_ACTION.deleted,
      actor_id,
    });
    return { deleted: true };
  }

  async restoreOrganization(organization_id: number, actor_id: number) {
    const result = await this.organizationRepository.restore({ id: organization_id });
    if (!result.affected) throw new NotFoundException('Organization not found');
    this.activityService.record({
      organization_id,
      action: ORGANIZATION_ACTIVITY_ACTION.restored,
      actor_id,
    });
    return this.getOrganizationAdmin(organization_id);
  }

  /** The organization behind an entity, e.g. findByType('seller', seller.id). */
  findByType(type: OrganizationType, type_id: number) {
    return this.organizationRepository.findOne({ where: { type, type_id } });
  }

  async getMyMemberships(user_id: number, query: PaginateQuery) {
    const qb = this.memberRepository
      .createQueryBuilder('member')
      .where('member.user_id = :user_id', { user_id })
      // Leave out memberships of deleted organizations.
      .andWhere(
        'member.organization_id IN (SELECT o.id FROM organizations o WHERE o.deleted_at IS NULL)'
      );
    return paginate(query, qb, myMembershipsPaginationConfig);
  }

  async getOrganizationWithConfig(organization_id: number) {
    const organization = await this.organizationRepository.findOne({
      where: { id: organization_id },
      relations: ['config'],
    });
    if (!organization) throw new NotFoundException('Organization not found');
    return organization;
  }

  /** Shared by members (name/slug/description) and the backoffice (+ status, link). */
  async updateOrganization(
    organization_id: number,
    dto: AdminUpdateOrganizationDto,
    actor_id: number
  ) {
    const organization = await this.organizationRepository.findOne({
      where: { id: organization_id },
      withDeleted: true,
    });
    if (!organization) throw new NotFoundException('Organization not found');

    await this.assertNameAndSlugFree(dto, organization.id);

    const type = dto.type ?? organization.type;
    const type_id = dto.type_id !== undefined ? dto.type_id : organization.type_id;
    if (type_id !== null && (type !== organization.type || type_id !== organization.type_id)) {
      await this.assertLinkFree({ type, type_id }, organization.id);
    }

    const fields: (keyof AdminUpdateOrganizationDto)[] = [
      'name',
      'slug',
      'description',
      'status',
      'is_verified',
      'type',
      'type_id',
    ];
    const before = { ...organization };
    for (const field of fields) {
      if (dto[field] !== undefined) Object.assign(organization, { [field]: dto[field] });
    }
    const saved = await this.organizationRepository.save(organization);

    const changes = diff(before, saved, fields);
    if (Object.keys(changes).length) {
      this.activityService.record({
        organization_id,
        action: changes.status
          ? ORGANIZATION_ACTIVITY_ACTION.status_changed
          : ORGANIZATION_ACTIVITY_ACTION.updated,
        actor_id,
        metadata: { changes },
      });
    }
    return saved;
  }

  async getConfig(organization_id: number) {
    const config = await this.configRepository.findOne({ where: { organization_id } });
    if (!config) throw new NotFoundException('Organization config not found');
    return config;
  }

  async updateConfig(organization_id: number, dto: UpdateOrganizationConfigDto, actor_id: number) {
    const config = await this.getConfig(organization_id);
    const before = { ...config };
    for (const [key, value] of Object.entries(dto)) {
      if (value !== undefined) Object.assign(config, { [key]: value });
    }
    const saved = await this.configRepository.save(config);

    const changes = diff(before, saved, Object.keys(dto) as (keyof OrganizationConfig)[]);
    if (Object.keys(changes).length) {
      this.activityService.record({
        organization_id,
        action: ORGANIZATION_ACTIVITY_ACTION.config_updated,
        actor_id,
        metadata: { changes },
      });
    }
    return saved;
  }

  // ─── Ownership ─────────────────────────────────────────────────────────

  /** By the owner, who re-enters their password. They become an admin. */
  async transferOwnership(organization: Organization, owner: User, dto: TransferOwnershipDto) {
    if (organization.owner_id !== owner.id) {
      throw AppException.forbidden(ERROR_CODE.ORGANIZATION_MEMBER_RANK_INSUFFICIENT);
    }

    await this.assertPassword(owner.id, dto.password);

    const result = await this.dataSource.transaction(async (manager) => {
      const newOwner = await manager.findOne(OrganizationMember, {
        where: {
          organization_id: organization.id,
          user_id: dto.new_owner_id,
          status: ORGANIZATION_MEMBER_STATUS.ACTIVE,
        },
      });
      if (!newOwner || newOwner.user_id === owner.id) {
        throw AppException.badRequest(ERROR_CODE.ORGANIZATION_NEW_OWNER_NOT_MEMBER);
      }
      await this.swapOwner(manager, organization, newOwner);
      return { owner_id: newOwner.user_id };
    });
    this.recordOwnershipTransfer(organization.id, owner.id, result.owner_id, owner.id);
    return result;
  }

  /** Backoffice recovery: the new owner joins if they aren't a member yet. */
  async transferOwnershipAdmin(
    organization_id: number,
    dto: AdminTransferOwnershipDto,
    actor_id: number
  ) {
    let previousOwnerId: number | null = null;
    const result = await this.dataSource.transaction(async (manager) => {
      const organization = await manager.findOne(Organization, { where: { id: organization_id } });
      if (!organization) throw new NotFoundException('Organization not found');
      if (organization.owner_id === dto.new_owner_id) {
        return { owner_id: organization.owner_id };
      }
      previousOwnerId = organization.owner_id;

      const user = await manager.findOne(User, { where: { id: dto.new_owner_id } });
      if (!user) throw new NotFoundException('User not found');

      let newOwner = await manager.findOne(OrganizationMember, {
        where: { organization_id, user_id: user.id },
        withDeleted: true,
      });
      if (newOwner?.deleted_at) await manager.restore(OrganizationMember, { id: newOwner.id });
      newOwner ??= manager.create(OrganizationMember, { organization_id, user_id: user.id });
      Object.assign(newOwner, {
        deleted_at: null,
        status: ORGANIZATION_MEMBER_STATUS.ACTIVE,
        joined_at: newOwner.joined_at ?? new Date(),
      });

      await this.swapOwner(manager, organization, newOwner);
      return { owner_id: user.id };
    });
    if (previousOwnerId !== null) {
      this.recordOwnershipTransfer(organization_id, previousOwnerId, result.owner_id, actor_id);
    }
    return result;
  }

  private recordOwnershipTransfer(
    organization_id: number,
    from_user_id: number,
    to_user_id: number,
    actor_id: number
  ) {
    this.activityService.record({
      organization_id,
      action: ORGANIZATION_ACTIVITY_ACTION.ownership_transferred,
      actor_id,
      metadata: { from_user_id, to_user_id },
    });
  }

  private async swapOwner(
    manager: EntityManager,
    organization: Organization,
    newOwner: OrganizationMember
  ) {
    const ownerRole = await findBuiltInRole(manager, BUILT_IN_ORGANIZATION_ROLE.OWNER);
    const adminRole = await findBuiltInRole(manager, BUILT_IN_ORGANIZATION_ROLE.ADMIN);

    await manager.update(
      OrganizationMember,
      { organization_id: organization.id, role_id: ownerRole.id },
      { role_id: adminRole.id }
    );
    newOwner.role_id = ownerRole.id;
    await manager.save(newOwner);
    await manager.update(Organization, { id: organization.id }, { owner_id: newOwner.user_id });
  }

  // ─── Members ───────────────────────────────────────────────────────────

  async getMembers(organization_id: number, query: PaginateQuery) {
    const qb = this.memberRepository
      .createQueryBuilder('member')
      .where('member.organization_id = :organization_id', { organization_id });
    return paginate(query, qb, organizationMemberPaginationConfig);
  }

  async getMember(organization_id: number, user_id: number) {
    const member = await this.memberRepository.findOne({
      where: { organization_id, user_id },
      relations: ['user', 'role'],
      select: { user: { id: true, full_name: true, email: true } },
    });
    if (!member) throw new NotFoundException('Organization member not found');
    return member;
  }

  async updateMember(
    organization_id: number,
    actor: OrganizationActor,
    user_id: number,
    dto: UpdateOrganizationMemberDto
  ) {
    const target = await this.memberRepository.findOne({
      where: { organization_id, user_id },
      relations: ['role'],
    });
    if (!target) throw new NotFoundException('Organization member not found');
    this.assertMayManage(actor, target);

    const before = { role_id: target.role_id, status: target.status };
    if (dto.role_id !== undefined && dto.role_id !== target.role_id) {
      const role = await getAssignableRole(this.dataSource.manager, organization_id, dto.role_id);
      assertMayAssignRole(actor.member.role, role);
      target.role_id = role.id;
      target.role = role;
    }
    if (dto.status) target.status = dto.status;

    const saved = await this.memberRepository.save(target);
    const changes = diff(before, saved, ['role_id', 'status']);
    if (Object.keys(changes).length) {
      this.activityService.record({
        organization_id,
        action: ORGANIZATION_ACTIVITY_ACTION.member_updated,
        actor_id: actor.member.user_id,
        metadata: { user_id, changes },
      });
    }
    return saved;
  }

  async removeMembers(organization_id: number, actor: OrganizationActor, user_ids: number[]) {
    const targets = await this.memberRepository.find({
      where: { organization_id, user_id: In(user_ids) },
      relations: ['role'],
    });
    const missing = user_ids.filter((id) => !targets.some((t) => t.user_id === id));
    if (missing.length) {
      throw new NotFoundException(`Organization members not found: ${missing.join(', ')}`);
    }
    for (const target of targets) this.assertMayManage(actor, target);

    await this.leave(organization_id, user_ids, ORGANIZATION_MEMBER_STATUS.REMOVED);
    this.activityService.record(
      ...user_ids.map((user_id) => ({
        organization_id,
        action: ORGANIZATION_ACTIVITY_ACTION.member_removed,
        actor_id: actor.member.user_id,
        metadata: { user_id },
      }))
    );
    return { removed: user_ids.length };
  }

  async quit(member: OrganizationMember) {
    if (isOwnerRole(member.role)) {
      throw AppException.badRequest(ERROR_CODE.ORGANIZATION_OWNER_PROTECTED);
    }
    await this.leave(member.organization_id, [member.user_id], ORGANIZATION_MEMBER_STATUS.LEFT);
    this.activityService.record({
      organization_id: member.organization_id,
      action: ORGANIZATION_ACTIVITY_ACTION.member_left,
      actor_id: member.user_id,
      metadata: { user_id: member.user_id },
    });
    return { left: true };
  }

  private async leave(
    organization_id: number,
    user_ids: number[],
    status: typeof ORGANIZATION_MEMBER_STATUS.REMOVED | typeof ORGANIZATION_MEMBER_STATUS.LEFT
  ) {
    await this.dataSource.transaction(async (manager) => {
      const ownerRole = await findBuiltInRole(manager, BUILT_IN_ORGANIZATION_ROLE.OWNER);
      const where = {
        organization_id,
        user_id: In(user_ids),
        role_id: Not(ownerRole.id),
      };
      await manager.update(OrganizationMember, where, { status });
      await manager.softDelete(OrganizationMember, where);
    });
  }

  /** Outrank the target, and not be the target — use quit for yourself. */
  private assertMayManage(actor: OrganizationActor, target: OrganizationMember) {
    if (isOwnerRole(target.role)) {
      throw AppException.forbidden(ERROR_CODE.ORGANIZATION_OWNER_PROTECTED);
    }
    const outranks = isOwnerRole(actor.member.role) || actor.member.role.rank > target.role.rank;
    if (target.user_id === actor.member.user_id || !outranks) {
      throw AppException.forbidden(ERROR_CODE.ORGANIZATION_MEMBER_RANK_INSUFFICIENT);
    }
  }

  // ─── Backoffice ────────────────────────────────────────────────────────

  async getOrganizations(query: PaginateQuery) {
    return paginate(query, this.organizationRepository, adminOrganizationPaginationConfig);
  }

  async getOrganizationAdmin(organization_id: number) {
    const organization = await this.organizationRepository.findOne({
      where: { id: organization_id },
      relations: ['config', 'owner'],
      withDeleted: true,
    });
    if (!organization) throw new NotFoundException('Organization not found');
    return organization;
  }

  private async assertPassword(user_id: number, password: string) {
    const withPassword = await this.dataSource
      .getRepository(User)
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('user.id = :id', { id: user_id })
      .getOne();
    if (!withPassword || !(await bcrypt.compare(password, withPassword.password))) {
      throw AppException.badRequest(ERROR_CODE.ORGANIZATION_PASSWORD_INVALID);
    }
  }

  async assertNameAndSlugFree(dto: { name?: string; slug?: string }, exceptId?: number) {
    const checks = [
      { field: 'slug' as const, code: ERROR_CODE.ORGANIZATION_SLUG_TAKEN },
      { field: 'name' as const, code: ERROR_CODE.ORGANIZATION_NAME_TAKEN },
    ];
    for (const { field, code } of checks) {
      const value = dto[field];
      if (!value) continue;
      const taken = await this.organizationRepository.findOne({
        where: { [field]: value },
        withDeleted: true,
        select: ['id'],
      });
      if (taken && taken.id !== exceptId) throw AppException.conflict(code, { [field]: value });
    }
  }

  private async assertLinkFree(link: OrganizationLink, exceptId?: number) {
    const taken = await this.organizationRepository.findOne({
      where: { type: link.type, type_id: link.type_id },
      withDeleted: true,
      select: ['id'],
    });
    if (taken && taken.id !== exceptId) {
      throw AppException.conflict(ERROR_CODE.ORGANIZATION_TYPE_LINK_TAKEN, { ...link });
    }
  }
}
