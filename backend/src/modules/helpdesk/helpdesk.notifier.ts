import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import type { Queue } from 'bullmq';
import { TeamMember } from 'src/modules/identity/teams/entities/team-member.entity';
import { TEAM_MEMBER_ROLE } from 'src/modules/identity/teams/types/team-member.type';
import { User } from 'src/modules/identity/users/entities/user.entity';
import {
  EMAIL_QUEUE,
  EMAIL_SUBJECTS,
  EMAIL_TEMPLATES,
  type EmailMetadata,
  type HelpdeskTicketReplyEmailContext,
  type HelpdeskTicketResolvedEmailContext,
  type LanguageCode,
} from 'src/modules/integrations/email/types/email.types';
import { NotificationService } from 'src/modules/platform/notification/notification.service';
import {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_TEMPLATES_TYPES,
} from 'src/modules/platform/notification/types/notification.types';
import { In, Repository } from 'typeorm';
import { Ticket } from './entities/ticket.entity';
import type { SlaBreach } from './sla.service';

/** Replies are quoted in the email up to this many characters. */
const EXCERPT_LENGTH = 1000;

/**
 * In-app notices, plus email to customers for agent replies and
 * resolutions (transactional: they answer the customer's own request).
 * Best effort — never fails the ticket action.
 */
@Injectable()
export class HelpdeskNotifier {
  private readonly logger = new Logger(HelpdeskNotifier.name);

  constructor(
    private readonly notificationService: NotificationService,
    @InjectRepository(Ticket)
    private readonly ticketRepository: Repository<Ticket>,
    @InjectRepository(TeamMember)
    private readonly memberRepository: Repository<TeamMember>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly configService: ConfigService,
    @InjectQueue(EMAIL_QUEUE) private readonly emailQueue: Queue<EmailMetadata>
  ) {}

  /** To the customer: in-app, and by email with the reply quoted. */
  async agentReplied(ticket: Ticket, body: string, agent: User) {
    await this.reply(ticket, ticket.customer_id, 'agent');
    await this.email(ticket, (customer, link) => ({
      template: EMAIL_TEMPLATES.helpdeskTicketReply,
      subject: EMAIL_SUBJECTS.helpdeskTicketReply,
      context: {
        lang: this.language(customer),
        username: customer.full_name || customer.email,
        ticketNumber: ticket.public_id,
        subject: ticket.subject,
        agentName: agent.full_name || 'Support',
        replyExcerpt: body.length > EXCERPT_LENGTH ? `${body.slice(0, EXCERPT_LENGTH)}…` : body,
        ticketLink: link,
      } satisfies HelpdeskTicketReplyEmailContext,
    }));
  }

  /** To the assignee, when there is one. */
  customerReplied(ticket: Ticket) {
    return ticket.assignee_id ? this.reply(ticket, ticket.assignee_id, 'customer') : undefined;
  }

  async resolved(ticket: Ticket) {
    await this.send([ticket.customer_id], NOTIFICATION_TEMPLATES_TYPES.HELPDESK_TICKET_RESOLVED, {
      ticket_id: ticket.id,
      public_id: ticket.public_id,
      subject: ticket.subject,
    });
    await this.email(ticket, (customer, link) => ({
      template: EMAIL_TEMPLATES.helpdeskTicketResolved,
      subject: EMAIL_SUBJECTS.helpdeskTicketResolved,
      context: {
        lang: this.language(customer),
        username: customer.full_name || customer.email,
        ticketNumber: ticket.public_id,
        subject: ticket.subject,
        ticketLink: link,
        reopenDays: this.configService.getOrThrow<number>('HELPDESK_REOPEN_DAYS'),
      } satisfies HelpdeskTicketResolvedEmailContext,
    }));
  }

  /**
   * To whoever opened the ticket, linking to where they follow it:
   * FRONTEND_URL/support/tickets/:id, or …/support/organizations/:org/tickets/:id.
   */
  private async email(
    ticket: Ticket,
    build: (customer: User, link: string) => Pick<EmailMetadata, 'template' | 'subject' | 'context'>
  ) {
    try {
      const customer = await this.userRepository.findOne({
        where: { id: ticket.customer_id },
        relations: ['settings'],
        select: { id: true, email: true, full_name: true, settings: { id: true, language: true } },
      });
      if (!customer?.email) return;
      const base = this.configService.getOrThrow<string>('FRONTEND_URL').replace(/\/$/, '');
      const link = ticket.organization_id
        ? `${base}/support/organizations/${ticket.organization_id}/tickets/${ticket.id}`
        : `${base}/support/tickets/${ticket.id}`;
      const message = build(customer, link);
      await this.emailQueue.add(
        message.template,
        { ...message, to: customer.email },
        { removeOnComplete: true }
      );
    } catch (error) {
      this.logger.warn(`Helpdesk email not queued: ${(error as Error).message}`);
    }
  }

  private language(user: User): LanguageCode {
    const lang = user.settings?.language;
    return lang === 'en' || lang === 'fr' || lang === 'ar' || lang === 'tn' ? lang : 'en';
  }

  async assigned(ticket: Ticket) {
    if (!ticket.assignee_id) return;
    await this.send([ticket.assignee_id], NOTIFICATION_TEMPLATES_TYPES.HELPDESK_TICKET_ASSIGNED, {
      ticket_id: ticket.id,
      public_id: ticket.public_id,
      subject: ticket.subject,
      priority: ticket.priority,
    });
  }

  /** To the assignee, or to the team's leads when nobody has it. */
  async slaBreached(breaches: SlaBreach[]) {
    if (!breaches.length) return;
    const tickets = await this.ticketRepository.find({
      where: { id: In(breaches.map((b) => b.ticket_id)) },
      select: ['id', 'public_id', 'subject', 'priority', 'assignee_id', 'team_id'],
    });
    const byId = new Map(tickets.map((t) => [t.id, t]));
    for (const breach of breaches) {
      const ticket = byId.get(breach.ticket_id);
      if (!ticket) continue;
      const recipients = ticket.assignee_id
        ? [ticket.assignee_id]
        : ticket.team_id
          ? (
              await this.memberRepository.find({
                where: { team_id: ticket.team_id, role: TEAM_MEMBER_ROLE.LEAD, is_active: true },
                select: ['user_id'],
              })
            ).map((m) => m.user_id)
          : [];
      await this.send(recipients, NOTIFICATION_TEMPLATES_TYPES.HELPDESK_SLA_BREACHED, {
        ticket_id: ticket.id,
        public_id: ticket.public_id,
        subject: ticket.subject,
        priority: ticket.priority,
        kind: breach.kind,
      });
    }
  }

  private reply(ticket: Ticket, recipient: number, from: 'agent' | 'customer') {
    return this.send([recipient], NOTIFICATION_TEMPLATES_TYPES.HELPDESK_TICKET_REPLY, {
      ticket_id: ticket.id,
      public_id: ticket.public_id,
      subject: ticket.subject,
      from,
    });
  }

  private async send(recipient_user_ids: number[], type: any, data: any) {
    if (!recipient_user_ids.length) return;
    try {
      await this.notificationService.notify({
        channel: NOTIFICATION_CHANNELS.IN_APP,
        type,
        data,
        recipient_user_ids,
      });
    } catch (error) {
      this.logger.warn(`Helpdesk notification not sent: ${(error as Error).message}`);
    }
  }
}
