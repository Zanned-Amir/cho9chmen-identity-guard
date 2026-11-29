import { randomBytes } from 'node:crypto';
import { InjectQueue } from '@nestjs/bullmq';
import {
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import type { Queue } from 'bullmq';
import { OrganizationMember } from 'src/modules/identity/organization/entities/organization-member.entity';
import type { Organization } from 'src/modules/identity/organization/entities/organization.entity';
import {
  EMAIL_QUEUE,
  EMAIL_SUBJECTS,
  EMAIL_TEMPLATES,
  type EmailMetadata,
  type GuardEnrollmentCodeEmailContext,
} from 'src/modules/integrations/email/types/email.types';
import { IsNull, LessThan, Repository } from 'typeorm';
import { hashDeviceToken, onGuardDeviceSeen, setGuardDeviceTokens } from './device-tokens.store';
import { GuardDevice } from './entities/guard-device.entity';
import { GuardMemberCode } from './entities/guard-member-code.entity';
import { GuardConfigService } from './guard-config.service';

const ROTATION_MS = 7 * 24 * 60 * 60_000;
const RESEND_INTERVAL_MS = 30_000;
const LAST_SEEN_WRITE_MS = 10 * 60_000;
export const MAX_DEVICES_LIMIT = 20;

const newMemberCode = () => randomBytes(5).toString('hex').toUpperCase();
const newDeviceToken = () => randomBytes(16).toString('hex').toUpperCase();

/**
 * Personal enrollment codes: one per member, rotated every week and sent by email (the mobile app
 * shows it too). A code connects up to `max_devices` browsers; each one gets its own device token,
 * so a weekly rotation never disconnects a browser that is already set up.
 * The console sees which devices are connected and when they were last active, never what they visit.
 */
@Injectable()
export class GuardMemberCodeService implements OnModuleInit {
  private readonly logger = new Logger(GuardMemberCodeService.name);
  private readonly lastSentAt = new Map<string, number>();
  private readonly lastSeenWritten = new Map<number, number>();

  constructor(
    @InjectRepository(GuardMemberCode) private readonly codes: Repository<GuardMemberCode>,
    @InjectRepository(GuardDevice) private readonly devices: Repository<GuardDevice>,
    @InjectRepository(OrganizationMember) private readonly members: Repository<OrganizationMember>,
    @InjectQueue(EMAIL_QUEUE) private readonly emailQueue: Queue<EmailMetadata>,
    private readonly config: GuardConfigService,
    private readonly env: ConfigService
  ) {}

  async onModuleInit() {
    onGuardDeviceSeen((deviceId) => this.touchGuardDevice(deviceId));
    await this.refreshGuardDeviceTokens();
  }

  // ---------------------------------------------------------------- console

  /** Active members with their code, device limit and connected devices. */
  async listMemberCodes(org: Organization) {
    const rows = await this.members
      .createQueryBuilder('m')
      .innerJoin('m.user', 'u')
      .select(['m.user_id AS user_id', 'u.email AS email', 'u.full_name AS full_name'])
      .where('m.organization_id = :org', { org: org.id })
      .andWhere("m.status = 'active'")
      .orderBy('u.full_name', 'ASC')
      .getRawMany<{ user_id: string; email: string; full_name: string | null }>();

    const result: Record<string, unknown>[] = [];
    for (const row of rows) {
      const userId = Number(row.user_id);
      const code = await this.ensureMemberCode(org.id, userId);
      const devices = await this.devices.find({
        where: { organization_id: org.id, user_id: userId, revoked_at: IsNull() },
        order: { created_at: 'ASC' },
      });
      result.push({
        user_id: userId,
        email: row.email,
        full_name: row.full_name,
        code: code.code,
        max_devices: code.max_devices,
        rotated_at: code.rotated_at,
        next_rotation_at: new Date(code.rotated_at.getTime() + ROTATION_MS),
        devices: devices.map((d) => ({
          id: d.id,
          label: d.label,
          user_agent: d.user_agent,
          connected_at: d.created_at,
          last_seen_at: d.last_seen_at,
        })),
      });
    }
    return result;
  }

  /** One member's page in the console: profile, code, browsers (active and disconnected). Never browsing. */
  async getMemberDetail(org: Organization, userId: number) {
    const member = await this.members
      .createQueryBuilder('m')
      .innerJoin('m.user', 'u')
      .leftJoin('m.role', 'r')
      .select([
        'm.user_id AS user_id',
        'm.status AS status',
        'm.joined_at AS joined_at',
        'm.created_at AS created_at',
        'u.email AS email',
        'u.full_name AS full_name',
        'r.name AS role_name',
        'r.label AS role_label',
      ])
      .where('m.organization_id = :org AND m.user_id = :userId', { org: org.id, userId })
      .getRawOne<Record<string, unknown>>();
    if (!member) throw new NotFoundException('Member not found');

    const active = member.status === 'active';
    const code = active ? await this.ensureMemberCode(org.id, userId) : null;
    const devices = await this.devices.find({
      where: { organization_id: org.id, user_id: userId },
      order: { created_at: 'DESC' },
      take: 30,
    });
    return {
      user_id: userId,
      email: member.email,
      full_name: member.full_name,
      status: member.status,
      role: { name: member.role_name, label: member.role_label },
      joined_at: member.joined_at ?? member.created_at,
      code: code?.code ?? null,
      max_devices: code?.max_devices ?? null,
      rotated_at: code?.rotated_at ?? null,
      next_rotation_at: code ? new Date(code.rotated_at.getTime() + ROTATION_MS) : null,
      devices: devices.map((d) => ({
        id: d.id,
        label: d.label,
        user_agent: d.user_agent,
        connected_at: d.created_at,
        last_seen_at: d.last_seen_at,
        revoked_at: d.revoked_at,
      })),
    };
  }

  async updateMemberMaxDevices(org: Organization, userId: number, maxDevices: number) {
    await this.assertActiveMember(org.id, userId);
    const code = await this.ensureMemberCode(org.id, userId);
    code.max_devices = maxDevices;
    await this.codes.save(code);
    return { user_id: userId, max_devices: code.max_devices };
  }

  /** New code now (e.g. after a leak). Connected browsers stay connected. */
  async rotateMemberCode(org: Organization, userId: number, notify = true) {
    await this.assertActiveMember(org.id, userId);
    const code = await this.ensureMemberCode(org.id, userId);
    code.code = newMemberCode();
    code.rotated_at = new Date();
    await this.codes.save(code);
    if (notify) await this.sendMemberCode(org, userId, true);
    return { user_id: userId, code: code.code, rotated_at: code.rotated_at };
  }

  /** Emails each member their own code (one member, or everyone). */
  async sendMemberCode(org: Organization, userId?: number, skipRateLimit = false) {
    const key = `${org.id}|${userId ?? 'all'}`;
    if (!skipRateLimit && Date.now() - (this.lastSentAt.get(key) ?? 0) < RESEND_INTERVAL_MS) {
      throw new HttpException(
        'Wait a few seconds before sending again',
        HttpStatus.TOO_MANY_REQUESTS
      );
    }
    const query = this.members
      .createQueryBuilder('m')
      .innerJoin('m.user', 'u')
      .select(['m.user_id AS user_id', 'u.email AS email'])
      .where('m.organization_id = :org', { org: org.id })
      .andWhere("m.status = 'active'");
    if (userId != null) query.andWhere('m.user_id = :userId', { userId });
    const recipients = await query.getRawMany<{ user_id: string; email: string }>();
    if (userId != null && recipients.length === 0) throw new NotFoundException('Member not found');

    const settings = await this.config.getOrganizationGuardSettings(org);
    const installLink = `${this.env.get<string>('FRONTEND_URL') ?? ''}/install#entreprise`;
    for (const recipient of recipients) {
      if (!recipient.email) continue;
      const code = await this.ensureMemberCode(org.id, Number(recipient.user_id));
      await this.emailQueue.add(
        EMAIL_TEMPLATES.guardEnrollmentCode,
        {
          template: EMAIL_TEMPLATES.guardEnrollmentCode,
          to: recipient.email,
          subject: EMAIL_SUBJECTS.guardEnrollmentCode,
          context: {
            lang: settings.default_language === 'en' ? 'en' : 'fr',
            username: org.name,
            organizationName: org.name,
            enrollmentCode: code.code,
            installLink,
          } satisfies GuardEnrollmentCodeEmailContext,
        },
        { removeOnComplete: true }
      );
    }
    this.lastSentAt.set(key, Date.now());
    return { sent: recipients.length };
  }

  async revokeGuardDevice(org: Organization, deviceId: number) {
    const device = await this.devices.findOne({
      where: { id: deviceId, organization_id: org.id, revoked_at: IsNull() },
    });
    if (!device) throw new NotFoundException('Device not found');
    device.revoked_at = new Date();
    await this.devices.save(device);
    await this.refreshGuardDeviceTokens();
    return { id: deviceId };
  }

  // ---------------------------------------------------------------- member (mobile app)

  async getMyMemberCode(org: Organization, userId: number) {
    await this.assertActiveMember(org.id, userId);
    const code = await this.ensureMemberCode(org.id, userId);
    const connected = await this.devices.count({
      where: { organization_id: org.id, user_id: userId, revoked_at: IsNull() },
    });
    return {
      code: code.code,
      max_devices: code.max_devices,
      connected_devices: connected,
      next_rotation_at: new Date(code.rotated_at.getTime() + ROTATION_MS),
    };
  }

  // ---------------------------------------------------------------- extension

  /** Personal code typed in the extension: registers this browser if the member has a free slot. */
  async enrollGuardDevice(rawCode: string, label?: string, userAgent?: string) {
    const code = await this.codes.findOne({ where: { code: rawCode.trim().toUpperCase() } });
    if (!code) throw new NotFoundException('Unknown enrollment code');
    const member = await this.members.findOne({
      where: { organization_id: code.organization_id, user_id: code.user_id },
    });
    if (!member || member.status !== 'active') {
      throw new ForbiddenException('This member is no longer active in the company');
    }
    const connected = await this.devices.count({
      where: { organization_id: code.organization_id, user_id: code.user_id, revoked_at: IsNull() },
    });
    if (connected >= code.max_devices) {
      throw new ConflictException(
        `Device limit reached (${code.max_devices}). Ask your company admin to free a slot.`
      );
    }
    const token = newDeviceToken();
    await this.devices.save(
      this.devices.create({
        organization_id: code.organization_id,
        user_id: code.user_id,
        token_hash: hashDeviceToken(token),
        label: label?.trim().slice(0, 80) || null,
        user_agent: userAgent?.slice(0, 300) || null,
        last_seen_at: new Date(),
      })
    );
    await this.refreshGuardDeviceTokens();
    return {
      ...this.config.describeOrganizationForEnrollment(code.organization_id),
      device_token: token,
    };
  }

  /** Called on guard checks: keeps "last active" fresh, at most one write per device every 10 minutes. */
  touchGuardDevice(deviceId: number) {
    const now = Date.now();
    if (now - (this.lastSeenWritten.get(deviceId) ?? 0) < LAST_SEEN_WRITE_MS) return;
    this.lastSeenWritten.set(deviceId, now);
    void this.devices.update({ id: deviceId }, { last_seen_at: new Date() }).catch(() => undefined);
  }

  // ---------------------------------------------------------------- weekly rotation

  /** Every hour: codes older than a week get a new value, emailed to their member. */
  @Cron('17 * * * *')
  async rotateExpiredMemberCodes() {
    const expired = await this.codes.find({
      where: { rotated_at: LessThan(new Date(Date.now() - ROTATION_MS)) },
      take: 200,
    });
    for (const code of expired) {
      try {
        code.code = newMemberCode();
        code.rotated_at = new Date();
        await this.codes.save(code);
        const org = {
          id: code.organization_id,
          name: this.config.organizationNameOf(code.organization_id),
        };
        await this.sendMemberCode(org as Organization, code.user_id, true);
      } catch (error) {
        this.logger.warn(
          `Weekly code rotation failed for member ${code.user_id}: ${(error as Error).message}`
        );
      }
    }
  }

  // ---------------------------------------------------------------- helpers

  private async ensureMemberCode(organizationId: number, userId: number) {
    const existing = await this.codes.findOne({
      where: { organization_id: organizationId, user_id: userId },
    });
    if (existing) return existing;
    return this.codes.save(
      this.codes.create({ organization_id: organizationId, user_id: userId, code: newMemberCode() })
    );
  }

  private async assertActiveMember(organizationId: number, userId: number) {
    const member = await this.members.findOne({
      where: { organization_id: organizationId, user_id: userId },
    });
    if (!member || member.status !== 'active') throw new NotFoundException('Member not found');
  }

  private async refreshGuardDeviceTokens() {
    const rows = await this.devices.find({
      where: { revoked_at: IsNull() },
      select: { id: true, token_hash: true, organization_id: true, user_id: true },
    });
    setGuardDeviceTokens(rows);
  }
}
