import { InjectQueue } from '@nestjs/bullmq';
import { HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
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
import { Repository } from 'typeorm';
import { GuardConfigService } from './guard-config.service';

const RESEND_INTERVAL_MS = 30_000;

/** The console sends the company's enrollment code to its members (the app also shows it once signed in). */
@Injectable()
export class GuardEnrollmentService {
  private readonly lastSentAt = new Map<string, number>();

  constructor(
    @InjectRepository(OrganizationMember) private readonly members: Repository<OrganizationMember>,
    @InjectQueue(EMAIL_QUEUE) private readonly emailQueue: Queue<EmailMetadata>,
    private readonly config: GuardConfigService,
    private readonly env: ConfigService
  ) {}

  /** To one member (`userId`) or to every active member. */
  async sendEnrollmentCode(org: Organization, userId?: number) {
    const key = `${org.id}|${userId ?? 'all'}`;
    if (Date.now() - (this.lastSentAt.get(key) ?? 0) < RESEND_INTERVAL_MS) {
      throw new HttpException(
        'Wait a few seconds before sending again',
        HttpStatus.TOO_MANY_REQUESTS
      );
    }

    const query = this.members
      .createQueryBuilder('m')
      .innerJoin('m.user', 'u')
      .select('u.email', 'email')
      .where('m.organization_id = :org', { org: org.id })
      .andWhere("m.status = 'active'");
    if (userId != null) query.andWhere('m.user_id = :userId', { userId });
    const recipients = (await query.getRawMany<{ email: string }>())
      .map((r) => r.email)
      .filter(Boolean);
    if (userId != null && recipients.length === 0) throw new NotFoundException('Member not found');

    const settings = await this.config.getOrganizationGuardSettings(org);
    const installLink = `${this.env.get<string>('FRONTEND_URL') ?? ''}/install`;
    for (const to of recipients) {
      await this.emailQueue.add(
        EMAIL_TEMPLATES.guardEnrollmentCode,
        {
          template: EMAIL_TEMPLATES.guardEnrollmentCode,
          to,
          subject: EMAIL_SUBJECTS.guardEnrollmentCode,
          context: {
            lang: settings.default_language === 'en' ? 'en' : 'fr',
            username: org.name,
            organizationName: org.name,
            enrollmentCode: settings.enrollment_code,
            installLink,
          } satisfies GuardEnrollmentCodeEmailContext,
        },
        { removeOnComplete: true }
      );
    }
    this.lastSentAt.set(key, Date.now());
    return { sent: recipients.length };
  }
}
