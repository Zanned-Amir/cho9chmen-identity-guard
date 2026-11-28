import * as crypto from 'node:crypto';
import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import type { Queue } from 'bullmq';
import { type PaginateQuery, paginate } from 'nestjs-paginate';
import { AppException } from 'src/common/errors/app.exception';
import { ERROR_CODE } from 'src/common/errors/error-codes';
import { SendCooldownService } from 'src/common/services/send-cooldown.service';
import { OrganizationActivityService } from 'src/modules/identity/organization/activity/organization-activity.service';
import { ORGANIZATION_ACTIVITY_ACTION } from 'src/modules/identity/organization/activity/organization-activity.types';
import type { OrganizationActor } from 'src/modules/identity/organization/decorators/organization.decorators';
import { OrganizationMember } from 'src/modules/identity/organization/entities/organization-member.entity';
import { OrganizationRole } from 'src/modules/identity/organization/entities/organization-role.entity';
import { Organization } from 'src/modules/identity/organization/entities/organization.entity';
import {
  BUILT_IN_ORGANIZATION_ROLE,
  ORGANIZATION_MEMBER_STATUS,
  ORGANIZATION_STATUS,
} from 'src/modules/identity/organization/types/organization.types';
import {
  assertMayAssignRole,
  findBuiltInRole,
  getAssignableRole,
} from 'src/modules/identity/organization/utils/organization-roles';
import { User } from 'src/modules/identity/users/entities/user.entity';
import {
  EMAIL_QUEUE,
  EMAIL_SUBJECTS,
  EMAIL_TEMPLATES,
  type EmailMetadata,
  type LanguageCode,
  type OrganizationInvitationEmailContext,
} from 'src/modules/integrations/email/types/email.types';
import { NotificationService } from 'src/modules/platform/notification/notification.service';
import {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_TEMPLATES_TYPES,
} from 'src/modules/platform/notification/types/notification.types';
import { DataSource, type EntityManager, In, LessThanOrEqual, Repository } from 'typeorm';
import type { CreateOrganizationInvitationDto } from './dto/invitation.dto';
import { Invitation } from './entities/invitation.entity';
import { invitationPaginationConfig } from './pagination/invitation.pagination';
import {
  DEFAULT_INVITATION_EXPIRY_DAYS,
  INVITATION_STATUS,
  INVITATION_TARGET_TYPES,
} from './types/invitation.types';

const EMAIL_LANGUAGES: readonly LanguageCode[] = ['en', 'fr', 'ar', 'tn'];

/** Between two resends of the same invitation. */
const RESEND_COOLDOWN_SECONDS = 60;

const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

/** Who is sending an organization invitation, as resolved by OrganizationGuard. */
export interface InvitationActor extends OrganizationActor {
  user: User;
}

interface PendingEmail {
  invitation: Invitation;
  token: string;
  inviteeName: string;
}

@Injectable()
export class InvitationService {
  private readonly logger = new Logger(InvitationService.name);

  constructor(
    @InjectRepository(Invitation)
    private readonly invitationRepository: Repository<Invitation>,
    @InjectRepository(Organization)
    private readonly organizationRepository: Repository<Organization>,
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    private readonly notificationService: NotificationService,
    private readonly activityService: OrganizationActivityService,
    private readonly sendCooldown: SendCooldownService,
    @InjectQueue(EMAIL_QUEUE) private readonly emailQueue: Queue<EmailMetadata>
  ) {}

  // ─── Sending (organization side) ───────────────────────────────────────

  async createOrganizationInvitations(
    organization: Organization,
    actor: InvitationActor,
    dtos: CreateOrganizationInvitationDto[]
  ): Promise<Invitation[]> {
    const emails = dtos.map((d) => d.email);
    const duplicate = emails.find((e, i) => emails.indexOf(e) !== i);
    if (duplicate) {
      throw AppException.conflict(ERROR_CODE.INVITATION_ALREADY_PENDING, { email: duplicate });
    }

    const pendingEmails: PendingEmail[] = [];

    const invitations = await this.dataSource.transaction(async (manager) => {
      const defaultRole = await findBuiltInRole(manager, BUILT_IN_ORGANIZATION_ROLE.MEMBER);
      const roles = new Map<number, OrganizationRole>(); // dto index → role
      for (const [i, dto] of dtos.entries()) {
        const role = dto.role_id
          ? await getAssignableRole(manager, organization.id, dto.role_id)
          : defaultRole;
        assertMayAssignRole(actor.member.role, role);
        roles.set(i, role);
      }

      const existingUsers = await manager.find(User, {
        where: { email: In(emails) },
        select: ['id', 'email', 'full_name'],
      });
      const usersByEmail = new Map(existingUsers.map((u) => [u.email, u]));

      if (existingUsers.length) {
        const members = await manager.find(OrganizationMember, {
          where: { organization_id: organization.id, user_id: In(existingUsers.map((u) => u.id)) },
        });
        if (members.length) {
          const memberEmail = existingUsers.find((u) => u.id === members[0].user_id)?.email;
          throw AppException.conflict(ERROR_CODE.ORGANIZATION_ALREADY_MEMBER, {
            email: memberEmail ?? null,
          });
        }
      }

      // A pending row past its expiry still holds the unique index.
      await manager.update(
        Invitation,
        {
          target_type: INVITATION_TARGET_TYPES.ORGANIZATION,
          target_id: organization.id,
          email: In(emails),
          status: INVITATION_STATUS.PENDING,
          expires_at: LessThanOrEqual(new Date()),
        },
        { status: INVITATION_STATUS.EXPIRED, resolved_at: new Date() }
      );

      const stillPending = await manager.findOne(Invitation, {
        where: {
          target_type: INVITATION_TARGET_TYPES.ORGANIZATION,
          target_id: organization.id,
          email: In(emails),
          status: INVITATION_STATUS.PENDING,
        },
      });
      if (stillPending) {
        throw AppException.conflict(ERROR_CODE.INVITATION_ALREADY_PENDING, {
          email: stillPending.email,
        });
      }

      const saved: Invitation[] = [];
      for (const [i, dto] of dtos.entries()) {
        const token = crypto.randomBytes(32).toString('hex');
        const expires_at = new Date();
        expires_at.setDate(
          expires_at.getDate() + (dto.expires_in_days ?? DEFAULT_INVITATION_EXPIRY_DAYS)
        );

        const invitee = usersByEmail.get(dto.email);
        const invitation = await manager.save(
          manager.create(Invitation, {
            email: dto.email,
            target_type: INVITATION_TARGET_TYPES.ORGANIZATION,
            target_id: organization.id,
            user_id: invitee?.id ?? null,
            inviter_id: actor.user.id,
            role_id: roles.get(i)?.id,
            token_hash: hashToken(token),
            status: INVITATION_STATUS.PENDING,
            expires_at,
          })
        );
        saved.push(invitation);

        if (dto.send_email !== false) {
          pendingEmails.push({
            invitation,
            token,
            inviteeName: invitee?.full_name || dto.email.split('@')[0],
          });
        }
      }
      return saved;
    });

    // Only once committed, so a rolled-back invitation never gets an email.
    await this.enqueueInvitationEmails(organization, actor.user, pendingEmails);
    await this.notifyInvitees(organization, actor.user, invitations);
    this.activityService.record(
      ...invitations.map((i) => ({
        organization_id: organization.id,
        action: ORGANIZATION_ACTIVITY_ACTION.invitation_sent,
        actor_id: actor.user.id,
        metadata: { invitation_id: i.id, email: i.email, role_id: i.role_id },
      }))
    );

    return invitations.map((i) => this.withoutTokenHash(i));
  }

  /**
   * New link (the old one stops working) and a fresh expiry, emailed again.
   * Pending only — an expired, declined or revoked one needs a new invite.
   */
  async resendOrganizationInvitation(
    organization: Organization,
    actor: InvitationActor,
    invitation_id: number
  ) {
    const invitation = await this.invitationRepository.findOne({
      where: {
        id: invitation_id,
        target_type: INVITATION_TARGET_TYPES.ORGANIZATION,
        target_id: organization.id,
      },
    });
    if (!invitation) throw new NotFoundException('Invitation not found');
    this.assertPending(invitation);

    // Still entitled to hand out that role (it may have been raised since).
    const role = invitation.role_id
      ? await getAssignableRole(this.dataSource.manager, organization.id, invitation.role_id)
      : await findBuiltInRole(this.dataSource.manager, BUILT_IN_ORGANIZATION_ROLE.MEMBER);
    assertMayAssignRole(actor.member.role, role);

    await this.sendCooldown.assertCooldown(
      `email:organization-invitation:${invitation.id}`,
      RESEND_COOLDOWN_SECONDS
    );

    const token = crypto.randomBytes(32).toString('hex');
    const expires_at = new Date();
    expires_at.setDate(expires_at.getDate() + DEFAULT_INVITATION_EXPIRY_DAYS);
    invitation.token_hash = hashToken(token);
    invitation.expires_at = expires_at;
    await this.invitationRepository.save(invitation);

    const invitee = invitation.user_id
      ? await this.dataSource.getRepository(User).findOne({
          where: { id: invitation.user_id },
          select: ['id', 'full_name'],
        })
      : null;
    await this.enqueueInvitationEmails(organization, actor.user, [
      { invitation, token, inviteeName: invitee?.full_name || invitation.email.split('@')[0] },
    ]);
    this.activityService.record({
      organization_id: organization.id,
      action: ORGANIZATION_ACTIVITY_ACTION.invitation_resent,
      actor_id: actor.user.id,
      metadata: { invitation_id: invitation.id, email: invitation.email },
    });

    return this.withoutTokenHash(invitation);
  }

  /** Pending invitations past their expiry become `expired` (InvitationCron). */
  async expireOverdueInvitations(): Promise<number> {
    const result = await this.invitationRepository.update(
      { status: INVITATION_STATUS.PENDING, expires_at: LessThanOrEqual(new Date()) },
      { status: INVITATION_STATUS.EXPIRED, resolved_at: new Date() }
    );
    return result.affected ?? 0;
  }

  async getOrganizationInvitations(organization_id: number, query: PaginateQuery) {
    const qb = this.invitationRepository
      .createQueryBuilder('invitation')
      .where('invitation.target_type = :type AND invitation.target_id = :id', {
        type: INVITATION_TARGET_TYPES.ORGANIZATION,
        id: organization_id,
      });
    return paginate(query, qb, invitationPaginationConfig);
  }

  async revokeOrganizationInvitation(
    organization_id: number,
    invitation_id: number,
    actor_id: number
  ) {
    const invitation = await this.invitationRepository.findOne({
      where: {
        id: invitation_id,
        target_type: INVITATION_TARGET_TYPES.ORGANIZATION,
        target_id: organization_id,
      },
    });
    if (!invitation) throw new NotFoundException('Invitation not found');
    this.assertPending(invitation);

    invitation.status = INVITATION_STATUS.REVOKED;
    invitation.resolved_at = new Date();
    const saved = await this.invitationRepository.save(invitation);
    this.activityService.record({
      organization_id,
      action: ORGANIZATION_ACTIVITY_ACTION.invitation_revoked,
      actor_id,
      metadata: { invitation_id, email: invitation.email },
    });
    return saved;
  }

  // ─── Receiving (invitee side) ──────────────────────────────────────────

  /** Pending, unexpired invitations addressed to this user. */
  async getMyInvitations(user: User, query: PaginateQuery) {
    const qb = this.invitationRepository
      .createQueryBuilder('invitation')
      .where('(invitation.user_id = :user_id OR invitation.email = :email)', {
        user_id: user.id,
        email: user.email.toLowerCase(),
      })
      .andWhere('invitation.status = :status', { status: INVITATION_STATUS.PENDING })
      .andWhere('invitation.expires_at > NOW()');

    const page = await paginate(query, qb, invitationPaginationConfig);

    // Name the organization each one is for — the invitee isn't a member
    // yet, so there's no other way for them to see it.
    const ids = [...new Set(page.data.map((i) => i.target_id))];
    const organizations = ids.length
      ? await this.organizationRepository.find({
          where: { id: In(ids) },
          select: ['id', 'name', 'slug'],
        })
      : [];
    const byId = new Map(organizations.map((o) => [o.id, o]));

    return {
      ...page,
      data: page.data.map((i) => ({ ...i, organization: byId.get(i.target_id) ?? null })),
    };
  }

  async acceptInvitation(user: User, invitation_id: number) {
    return this.resolveForInvitee(user, { id: invitation_id }, INVITATION_STATUS.ACCEPTED);
  }

  async declineInvitation(user: User, invitation_id: number) {
    return this.resolveForInvitee(user, { id: invitation_id }, INVITATION_STATUS.DECLINED);
  }

  /** From the emailed link; the signed-in account must own the address. */
  async acceptInvitationByToken(user: User, token: string) {
    return this.resolveForInvitee(
      user,
      { token_hash: hashToken(token) },
      INVITATION_STATUS.ACCEPTED
    );
  }

  // ─── Backoffice ────────────────────────────────────────────────────────

  async getInvitations(query: PaginateQuery) {
    return paginate(query, this.invitationRepository, invitationPaginationConfig);
  }

  async getInvitationById(id: number) {
    const invitation = await this.invitationRepository.findOne({
      where: { id },
      relations: ['inviter', 'user'],
    });
    if (!invitation) throw new NotFoundException('Invitation not found');
    return invitation;
  }

  // ─── Internals ─────────────────────────────────────────────────────────

  private async resolveForInvitee(
    user: User,
    where: { id: number } | { token_hash: string },
    outcome: typeof INVITATION_STATUS.ACCEPTED | typeof INVITATION_STATUS.DECLINED
  ) {
    const byToken = 'token_hash' in where;
    const email = user.email.toLowerCase();

    const resolved = await this.dataSource.transaction(async (manager) => {
      const invitation = await manager.findOne(Invitation, {
        where,
        lock: { mode: 'pessimistic_write' },
      });

      const addressedToUser =
        invitation && (invitation.email === email || invitation.user_id === user.id);

      if (!invitation || (!byToken && !addressedToUser)) {
        if (byToken) throw AppException.badRequest(ERROR_CODE.INVITATION_LINK_INVALID);
        throw new NotFoundException('Invitation not found');
      }
      if (!addressedToUser) {
        throw AppException.forbidden(ERROR_CODE.INVITATION_EMAIL_MISMATCH);
      }

      this.assertPending(invitation);
      if (invitation.expires_at <= new Date()) {
        throw AppException.badRequest(ERROR_CODE.INVITATION_LINK_EXPIRED);
      }

      if (outcome === INVITATION_STATUS.ACCEPTED) {
        await this.joinOrganization(manager, invitation, user.id);
      }

      invitation.status = outcome;
      invitation.user_id = user.id;
      invitation.resolved_at = new Date();
      await manager.save(invitation);

      return {
        status: outcome,
        target_type: invitation.target_type,
        target_id: invitation.target_id,
        role_id: invitation.role_id,
        invitation_id: invitation.id,
      };
    });

    if (resolved.target_type === INVITATION_TARGET_TYPES.ORGANIZATION) {
      const joined = outcome === INVITATION_STATUS.ACCEPTED;
      this.activityService.record({
        organization_id: resolved.target_id,
        action: joined
          ? ORGANIZATION_ACTIVITY_ACTION.member_joined
          : ORGANIZATION_ACTIVITY_ACTION.invitation_declined,
        actor_id: user.id,
        metadata: {
          invitation_id: resolved.invitation_id,
          user_id: user.id,
          role_id: resolved.role_id,
        },
      });
    }
    return resolved;
  }

  private async joinOrganization(manager: EntityManager, invitation: Invitation, user_id: number) {
    const organization = await manager.findOne(Organization, {
      where: { id: invitation.target_id },
    });
    if (!organization || organization.status !== ORGANIZATION_STATUS.ACTIVE) {
      throw AppException.forbidden(ERROR_CODE.ORGANIZATION_INACTIVE, {
        status: organization?.status ?? null,
      });
    }

    const existing = await manager.findOne(OrganizationMember, {
      where: { organization_id: organization.id, user_id },
      withDeleted: true,
    });
    if (existing && !existing.deleted_at) {
      throw AppException.conflict(ERROR_CODE.ORGANIZATION_ALREADY_MEMBER);
    }

    // Someone who left or was removed gets their old row back, so the
    // unique (organization_id, user_id) pair keeps holding.
    if (existing) await manager.restore(OrganizationMember, { id: existing.id });

    const role_id =
      invitation.role_id ?? (await findBuiltInRole(manager, BUILT_IN_ORGANIZATION_ROLE.MEMBER)).id;

    const member =
      existing ?? manager.create(OrganizationMember, { organization_id: organization.id, user_id });
    Object.assign(member, {
      deleted_at: null,
      role_id,
      status: ORGANIZATION_MEMBER_STATUS.ACTIVE,
      joined_at: new Date(),
    });
    await manager.save(member);
  }

  private assertPending(invitation: Invitation) {
    if (invitation.status !== INVITATION_STATUS.PENDING) {
      throw AppException.conflict(ERROR_CODE.INVITATION_ALREADY_RESOLVED, {
        status: invitation.status,
      });
    }
  }

  private async enqueueInvitationEmails(
    organization: Organization,
    inviter: User,
    pending: PendingEmail[]
  ) {
    if (!pending.length) return;

    const frontendUrl = this.configService.getOrThrow<string>('FRONTEND_URL');
    const configLanguage = (
      await this.dataSource.getRepository(Organization).findOne({
        where: { id: organization.id },
        relations: ['config'],
      })
    )?.config?.language;
    const lang = EMAIL_LANGUAGES.find((l) => l === configLanguage) ?? 'en';

    await this.emailQueue.addBulk(
      pending.map(({ invitation, token, inviteeName }) => ({
        name: EMAIL_TEMPLATES.organizationInvitation,
        data: {
          template: EMAIL_TEMPLATES.organizationInvitation,
          to: invitation.email,
          subject: EMAIL_SUBJECTS.organizationInvitation,
          context: {
            lang,
            username: inviteeName,
            organizationName: organization.name,
            inviterName: inviter.full_name || inviter.email,
            invitationLink: `${frontendUrl}/invitations/accept?token=${token}`,
            expiryTime: invitation.expires_at,
          } satisfies OrganizationInvitationEmailContext,
        },
        opts: { removeOnComplete: true },
      }))
    );

    this.logger.log(
      `Queued ${pending.length} invitation email(s) for organization ${organization.id}`
    );
  }

  /** In-app, for invitees who already have an account; best effort. */
  private async notifyInvitees(
    organization: Organization,
    inviter: User,
    invitations: Invitation[]
  ) {
    const withAccount = invitations.filter((i) => i.user_id !== null);
    if (!withAccount.length) return;

    const roleIds = [...new Set(withAccount.map((i) => i.role_id).filter((id) => id !== null))];
    const roles = await this.dataSource
      .getRepository(OrganizationRole)
      .find({ where: { id: In(roleIds) }, select: ['id', 'label'] });
    const labelById = new Map(roles.map((r) => [r.id, r.label]));

    for (const invitation of withAccount) {
      try {
        await this.notificationService.notify({
          channel: NOTIFICATION_CHANNELS.IN_APP,
          type: NOTIFICATION_TEMPLATES_TYPES.ORGANIZATION_INVITATION_RECEIVED,
          recipient_user_ids: [invitation.user_id as number],
          data: {
            invitation_id: invitation.id,
            organization_id: organization.id,
            organization_name: organization.name,
            inviter_name: inviter.full_name || inviter.email,
            role_label: labelById.get(invitation.role_id as number) ?? '',
          },
        });
      } catch (error) {
        this.logger.warn(
          `Invitation notification not sent: ${error instanceof Error ? error.message : error}`
        );
      }
    }
  }

  private withoutTokenHash(invitation: Invitation): Invitation {
    const { token_hash: _omit, ...rest } = invitation;
    return rest as Invitation;
  }
}
