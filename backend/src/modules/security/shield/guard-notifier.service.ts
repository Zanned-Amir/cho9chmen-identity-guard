import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { OrganizationMember } from 'src/modules/identity/organization/entities/organization-member.entity';
import { NotificationService } from 'src/modules/platform/notification/notification.service';
import {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_SCOPES,
  NOTIFICATION_TEMPLATES_TYPES,
  type NotifyInput,
} from 'src/modules/platform/notification/types/notification.types';
import { Repository } from 'typeorm';

/** User reports that raise a backoffice notification (first one, then milestones). */
const FAKE_REPORT_MILESTONES = new Set([1, 5, 20, 100]);

/**
 * In-app notifications for the two consoles. Content is about attacks and reviews,
 * never about an employee: fake domains, counts, company names.
 */
@Injectable()
export class GuardNotifierService {
  private readonly logger = new Logger(GuardNotifierService.name);

  constructor(
    private readonly notifications: NotificationService,
    @InjectRepository(OrganizationMember)
    private readonly members: Repository<OrganizationMember>
  ) {}

  /** To the company's security team (owners and admins): console bell and their phones. */
  async notifyCompanyImitation(input: {
    organization_id: number;
    fake_domain: string;
    imitated_domain: string;
    detections: number;
    is_test: boolean;
    action: 'block' | 'warn';
  }) {
    // Security team only; the alert carries a fake address and a count, never who hit it.
    const recipients = await this.listCompanyAdminIds(input.organization_id);
    if (recipients.length === 0) return;
    for (const channel of [NOTIFICATION_CHANNELS.IN_APP, NOTIFICATION_CHANNELS.PUSH]) {
      await this.send({
        channel,
        type: NOTIFICATION_TEMPLATES_TYPES.GUARD_COMPANY_IMITATION,
        recipient_user_ids: recipients,
        data: input,
      });
    }
  }

  /** To one member: their own browser stopped a fake page (their phone and their feed only). */
  async notifyMemberProtected(input: {
    user_id: number;
    fake_domain: string;
    imitated_brand: string | null;
    action: 'block' | 'warn';
  }) {
    const { user_id, ...data } = input;
    for (const channel of [NOTIFICATION_CHANNELS.IN_APP, NOTIFICATION_CHANNELS.PUSH]) {
      await this.send({
        channel,
        type: NOTIFICATION_TEMPLATES_TYPES.GUARD_MEMBER_PROTECTED,
        recipient_user_ids: [user_id],
        data,
      });
    }
  }

  /** Active owners and admins of a company: its security team. */
  async listCompanyAdminIds(organizationId: number) {
    const rows = await this.members
      .createQueryBuilder('m')
      .innerJoin('m.role', 'r')
      .select('m.user_id', 'user_id')
      .where('m.organization_id = :id', { id: organizationId })
      .andWhere("m.status = 'active'")
      .andWhere('r.name IN (:...roles)', { roles: ['owner', 'admin'] })
      .getRawMany<{ user_id: string }>();
    return rows.map((r) => Number(r.user_id));
  }

  /** Active members of a company (for notices about its own settings). */
  async listCompanyMemberIds(organizationId: number) {
    const rows = await this.members
      .createQueryBuilder('m')
      .select('m.user_id', 'user_id')
      .where('m.organization_id = :id', { id: organizationId })
      .andWhere("m.status = 'active'")
      .getRawMany<{ user_id: string }>();
    return rows.map((r) => Number(r.user_id));
  }

  /** Push to the members' phones: a test, or the company switched between block and warn. */
  async notifyCompanyNotice(
    organizationId: number,
    organizationName: string,
    kind: 'test' | 'mode_block' | 'mode_warn'
  ) {
    const recipients = await this.listCompanyMemberIds(organizationId);
    if (recipients.length === 0) return;
    await this.send({
      channel: NOTIFICATION_CHANNELS.PUSH,
      type: NOTIFICATION_TEMPLATES_TYPES.GUARD_COMPANY_NOTICE,
      recipient_user_ids: recipients,
      data: { organization_name: organizationName, kind },
    });
  }

  /** To our team: new company login domains wait for an ownership check. */
  notifyDomainsToReview(organizationName: string, domains: string[]) {
    if (domains.length === 0) return Promise.resolve();
    return this.send({
      channel: NOTIFICATION_CHANNELS.IN_APP,
      type: NOTIFICATION_TEMPLATES_TYPES.GUARD_DOMAINS_TO_REVIEW,
      scopes: [NOTIFICATION_SCOPES.BACKOFFICE],
      data: { organization_name: organizationName, domains },
    });
  }

  /** To our team, on the first report of a page and at a few milestones (not on every tap). */
  notifyFakeReported(domain: string, reports: number) {
    if (!FAKE_REPORT_MILESTONES.has(reports)) return Promise.resolve();
    return this.send({
      channel: NOTIFICATION_CHANNELS.IN_APP,
      type: NOTIFICATION_TEMPLATES_TYPES.GUARD_FAKE_REPORTED,
      scopes: [NOTIFICATION_SCOPES.BACKOFFICE],
      data: { domain, reports },
    });
  }

  /** To our team: a company asked for an account through the public form. */
  notifyCompanyRequest(companyName: string) {
    return this.send({
      channel: NOTIFICATION_CHANNELS.IN_APP,
      type: NOTIFICATION_TEMPLATES_TYPES.GUARD_COMPANY_REQUEST,
      scopes: [NOTIFICATION_SCOPES.BACKOFFICE],
      data: { company_name: companyName },
    });
  }

  /** A notification failing must never break protection or a save. */
  private async send(input: NotifyInput) {
    try {
      await this.notifications.notify(input);
    } catch (error) {
      this.logger.warn(`Notification ${input.type} not sent: ${(error as Error).message}`);
    }
  }
}
