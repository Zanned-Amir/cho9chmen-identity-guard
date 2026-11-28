import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { FilterOperator, type PaginateConfig, type PaginateQuery, paginate } from 'nestjs-paginate';
import { AppException } from 'src/common/errors/app.exception';
import { ERROR_CODE } from 'src/common/errors/error-codes';
import { getMultipleFileOptions } from 'src/common/utils/file.utils';
import { OrganizationMember } from 'src/modules/identity/organization/entities/organization-member.entity';
import { TeamMember } from 'src/modules/identity/teams/entities/team-member.entity';
import { Team } from 'src/modules/identity/teams/entities/team.entity';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { FilesService } from 'src/modules/platform/files/files.service';
import { ENTITES_TYPES } from 'src/modules/platform/files/types/files.types';
import { DataSource, type EntityManager, In, IsNull, type QueryRunner, Repository } from 'typeorm';
import type {
  AgentReplyDto,
  AgentUpdateTicketDto,
  AssignTicketDto,
  ChangeStatusDto,
  CreateTicketDto,
  CreateTicketForCustomerDto,
  EscalateTicketDto,
  MergeTicketsDto,
  ReplyDto,
} from './dto/helpdesk.dto';
import { TicketEvent } from './entities/ticket-event.entity';
import { TicketMessage } from './entities/ticket-message.entity';
import { TicketTag } from './entities/ticket-tag.entity';
import { Ticket } from './entities/ticket.entity';
import {
  type AgentScope,
  type HelpdeskCaller,
  canAssign,
  canSee,
  canWork,
  resolveAgentScope,
} from './helpdesk-access';
import { HelpdeskNotifier } from './helpdesk.notifier';
import {
  ACTOR_TYPE,
  type ActorType,
  CATEGORY_ROUTING,
  DEFAULT_SUPPORT_TEAM,
  MESSAGE_EDIT_WINDOW_MS,
  STATUS_TRANSITIONS,
  TICKET_CHANNEL,
  TICKET_EVENT,
  TICKET_STATUS,
  type TicketChannel,
  type TicketEventType,
  type TicketStatus,
  UNRESOLVED_STATUSES,
} from './helpdesk.types';
import { SlaService } from './sla.service';

export const ticketPaginationConfig: PaginateConfig<Ticket> = {
  sortableColumns: ['id', 'created_at', 'updated_at', 'priority', 'resolution_due_at'],
  defaultSortBy: [['id', 'DESC']],
  searchableColumns: ['public_id', 'subject'],
  filterableColumns: {
    status: [FilterOperator.EQ, FilterOperator.IN],
    priority: [FilterOperator.EQ, FilterOperator.IN],
    category: [FilterOperator.EQ, FilterOperator.IN],
    channel: [FilterOperator.EQ],
    team_id: [FilterOperator.EQ, FilterOperator.IN, FilterOperator.NULL],
    assignee_id: [FilterOperator.EQ, FilterOperator.NULL],
    customer_id: [FilterOperator.EQ],
    resolution_breached_at: [FilterOperator.NULL],
    created_at: [FilterOperator.GTE, FilterOperator.LTE, FilterOperator.BTW],
  },
  relations: ['tags'],
  maxLimit: 100,
};

const messagePaginationConfig: PaginateConfig<TicketMessage> = {
  sortableColumns: ['id'],
  defaultSortBy: [['id', 'ASC']],
  maxLimit: 100,
};

const eventPaginationConfig: PaginateConfig<TicketEvent> = {
  sortableColumns: ['id'],
  defaultSortBy: [['id', 'ASC']],
  filterableColumns: { type: [FilterOperator.EQ, FilterOperator.IN] },
  maxLimit: 100,
};

/** What a customer sees of their ticket: no team routing, SLA or internal fields. */
const CUSTOMER_FIELDS = [
  'id',
  'public_id',
  'subject',
  'description',
  'status',
  'priority',
  'category',
  'channel',
  'reference_type',
  'reference_id',
  'customer_id',
  'organization_id',
  'merged_into_ticket_id',
  'first_response_at',
  'resolved_at',
  'closed_at',
  'created_at',
  'updated_at',
] as const satisfies readonly (keyof Ticket)[];

/** Who opens and follows tickets: a user, for themselves or for an organization. */
export interface Requester {
  user: User;
  organization_id: number | null;
}

function owns(requester: Requester, ticket: Pick<Ticket, 'customer_id' | 'organization_id'>) {
  return requester.organization_id !== null
    ? ticket.organization_id === requester.organization_id
    : ticket.customer_id === requester.user.id && ticket.organization_id === null;
}

/** Only the listed fields of an entity (what a customer may see). */
function project<T extends object, K extends keyof T>(entity: T, fields: readonly K[]): Pick<T, K> {
  return Object.fromEntries(fields.map((f) => [f, entity[f]])) as Pick<T, K>;
}

@Injectable()
export class TicketsService {
  constructor(
    @InjectRepository(Ticket)
    private readonly ticketRepository: Repository<Ticket>,
    @InjectRepository(TicketMessage)
    private readonly messageRepository: Repository<TicketMessage>,
    @InjectRepository(TicketEvent)
    private readonly eventRepository: Repository<TicketEvent>,
    private readonly sla: SlaService,
    private readonly filesService: FilesService,
    private readonly notifier: HelpdeskNotifier,
    private readonly configService: ConfigService,
    private readonly dataSource: DataSource
  ) {}

  // ═══ Customer side ═════════════════════════════════════════════════
  // A requester is a user acting for themselves (organization_id null) or
  // for an organization: then every member allowed organization_support
  // sees and follows the organization's tickets, not only who opened them.

  async createByCustomer(requester: Requester, dto: CreateTicketDto, files: Express.Multer.File[]) {
    return this.create({
      dto,
      customer_id: requester.user.id,
      organization_id: requester.organization_id,
      channel: TICKET_CHANNEL.WEB,
      actor: { id: requester.user.id, type: ACTOR_TYPE.CUSTOMER },
      files,
    });
  }

  listForCustomer(requester: Requester, query: PaginateQuery) {
    const qb = this.ticketRepository.createQueryBuilder('ticket');
    if (requester.organization_id !== null) {
      qb.where('ticket.organization_id = :org', { org: requester.organization_id });
    } else {
      qb.where('ticket.customer_id = :me AND ticket.organization_id IS NULL', {
        me: requester.user.id,
      });
    }
    return paginate(query, qb, {
      ...ticketPaginationConfig,
      relations: [],
      select: [...CUSTOMER_FIELDS],
    });
  }

  async getForCustomer(requester: Requester, ticket_id: number) {
    const ticket = await this.ticketRepository.findOne({
      where: { id: ticket_id },
      select: [...CUSTOMER_FIELDS],
    });
    if (!ticket || !owns(requester, ticket)) throw new NotFoundException('Ticket not found');
    const attachments = await this.filesService.getFileUrlsByEntity(
      ENTITES_TYPES.TICKET,
      String(ticket.id)
    );
    return { ...ticket, attachments };
  }

  /** Public replies only. */
  async messagesForCustomer(requester: Requester, ticket_id: number, query: PaginateQuery) {
    await this.getForCustomer(requester, ticket_id);
    const qb = this.messageRepository
      .createQueryBuilder('message')
      .where('message.ticket_id = :ticket_id AND message.is_internal = false', { ticket_id });
    return this.withAttachments(await paginate(query, qb, messagePaginationConfig));
  }

  /**
   * A reply on a resolved ticket reopens it; a closed one has to be
   * reopened explicitly (within HELPDESK_REOPEN_DAYS).
   */
  async replyAsCustomer(
    requester: Requester,
    ticket_id: number,
    dto: ReplyDto,
    files: Express.Multer.File[]
  ) {
    const actor = { id: requester.user.id, type: ACTOR_TYPE.CUSTOMER };
    const { ticket, message } = await this.inTransaction(async (qr) => {
      const m = qr.manager;
      const ticket = await this.lockOwned(m, requester, ticket_id);
      if (ticket.status === TICKET_STATUS.CLOSED) {
        throw AppException.conflict(ERROR_CODE.TICKET_CLOSED);
      }
      if (ticket.status === TICKET_STATUS.RESOLVED) {
        await this.reopen(m, ticket, actor, 'customer_reply');
      } else if (ticket.status === TICKET_STATUS.PENDING_CUSTOMER) {
        await this.setStatus(m, ticket, TICKET_STATUS.OPEN, actor);
      }
      ticket.last_customer_reply_at = new Date();
      await m.save(ticket);
      const message = await this.addMessage(qr, ticket, dto.body, false, actor, files);
      return { ticket, message };
    });
    await this.notifier.customerReplied(ticket);
    return message;
  }

  async reopenAsCustomer(requester: Requester, ticket_id: number, reason?: string) {
    return this.dataSource.transaction(async (m) => {
      const ticket = await this.lockOwned(m, requester, ticket_id);
      if (ticket.status !== TICKET_STATUS.RESOLVED && ticket.status !== TICKET_STATUS.CLOSED) {
        throw AppException.conflict(ERROR_CODE.TICKET_STATUS_TRANSITION_INVALID, {
          from: ticket.status,
          to: TICKET_STATUS.OPEN,
        });
      }
      const windowDays = this.configService.getOrThrow<number>('HELPDESK_REOPEN_DAYS');
      const endedAt = ticket.closed_at ?? ticket.resolved_at;
      if (endedAt && Date.now() - endedAt.getTime() > windowDays * 86_400_000) {
        throw AppException.conflict(ERROR_CODE.TICKET_REOPEN_WINDOW_EXPIRED, { days: windowDays });
      }
      if (ticket.merged_into_ticket_id) {
        throw AppException.conflict(ERROR_CODE.TICKET_MERGE_INVALID, {
          merged_into_ticket_id: ticket.merged_into_ticket_id,
        });
      }
      await this.reopen(
        m,
        ticket,
        { id: requester.user.id, type: ACTOR_TYPE.CUSTOMER },
        reason ?? null
      );
      return project(await m.save(ticket), CUSTOMER_FIELDS);
    });
  }

  /** The requester is done with it. */
  async closeAsCustomer(requester: Requester, ticket_id: number) {
    return this.dataSource.transaction(async (m) => {
      const ticket = await this.lockOwned(m, requester, ticket_id);
      await this.setStatus(m, ticket, TICKET_STATUS.CLOSED, {
        id: requester.user.id,
        type: ACTOR_TYPE.CUSTOMER,
      });
      return project(await m.save(ticket), CUSTOMER_FIELDS);
    });
  }

  /** Customers fix their own message (on a ticket they can still see) for a short while. */
  async editCustomerMessage(
    requester: Requester,
    ticket_id: number,
    message_id: number,
    body: string
  ) {
    await this.getForCustomer(requester, ticket_id);
    return this.editMessage(requester.user, ticket_id, message_id, body, false);
  }

  /** Authors may fix their own message for a short while. */
  async editMessage(
    author: User,
    ticket_id: number,
    message_id: number,
    body: string,
    asAgent = false
  ) {
    const message = await this.messageRepository.findOne({ where: { id: message_id, ticket_id } });
    if (!message || message.author_id !== author.id)
      throw new NotFoundException('Message not found');
    if (!asAgent && message.is_internal) throw new NotFoundException('Message not found');
    if (Date.now() - message.created_at.getTime() > MESSAGE_EDIT_WINDOW_MS) {
      throw AppException.forbidden(ERROR_CODE.MESSAGE_EDIT_WINDOW_EXPIRED, {
        minutes: MESSAGE_EDIT_WINDOW_MS / 60000,
      });
    }
    message.body = body;
    message.edited_at = new Date();
    return this.messageRepository.save(message);
  }

  // ═══ Agent side ════════════════════════════════════════════════════

  scope(caller: HelpdeskCaller) {
    return resolveAgentScope(this.dataSource.manager, caller);
  }

  /** Unassigned, unresolved tickets of the agent's teams, most urgent first. */
  async queue(caller: HelpdeskCaller, query: PaginateQuery) {
    const scope = await this.scope(caller);
    const qb = this.ticketRepository
      .createQueryBuilder('ticket')
      .where('ticket.assignee_id IS NULL')
      .andWhere('ticket.status IN (:...open)', { open: UNRESOLVED_STATUSES });
    if (!scope.is_manager) {
      qb.andWhere('ticket.team_id IN (:...teams)', {
        teams: scope.team_ids.length ? scope.team_ids : [-1],
      });
    }
    return paginate(query, qb, {
      ...ticketPaginationConfig,
      defaultSortBy: [
        ['resolution_due_at', 'ASC'],
        ['id', 'ASC'],
      ],
    });
  }

  /** Everything the agent may see: their teams' tickets and their own. */
  async listForAgent(caller: HelpdeskCaller, query: PaginateQuery) {
    const scope = await this.scope(caller);
    const qb = this.ticketRepository.createQueryBuilder('ticket');
    if (!scope.is_manager) {
      qb.where('(ticket.assignee_id = :me OR ticket.team_id IN (:...teams))', {
        me: scope.user.id,
        teams: scope.team_ids.length ? scope.team_ids : [-1],
      });
    }
    return paginate(query, qb, ticketPaginationConfig);
  }

  async getForAgent(caller: HelpdeskCaller, ticket_id: number) {
    const scope = await this.scope(caller);
    const ticket = await this.ticketRepository.findOne({
      where: { id: ticket_id },
      relations: ['tags', 'customer', 'assignee', 'team', 'sla_policy', 'organization'],
      select: {
        customer: { id: true, full_name: true, email: true },
        assignee: { id: true, full_name: true },
        organization: { id: true, name: true, slug: true },
      },
    });
    if (!ticket || !canSee(scope, ticket)) throw new NotFoundException('Ticket not found');
    const attachments = await this.filesService.getFileUrlsByEntity(
      ENTITES_TYPES.TICKET,
      String(ticket.id)
    );
    return { ...ticket, attachments };
  }

  /** Including internal notes. */
  async messagesForAgent(caller: HelpdeskCaller, ticket_id: number, query: PaginateQuery) {
    await this.getVisible(await this.scope(caller), ticket_id);
    const qb = this.messageRepository
      .createQueryBuilder('message')
      .where('message.ticket_id = :ticket_id', { ticket_id });
    return this.withAttachments(await paginate(query, qb, messagePaginationConfig));
  }

  async events(caller: HelpdeskCaller, ticket_id: number, query: PaginateQuery) {
    await this.getVisible(await this.scope(caller), ticket_id);
    const qb = this.eventRepository
      .createQueryBuilder('event')
      .where('event.ticket_id = :ticket_id', { ticket_id });
    return paginate(query, qb, eventPaginationConfig);
  }

  /** Take an unassigned ticket from one of your teams. */
  async pick(caller: HelpdeskCaller, ticket_id: number) {
    const scope = await this.scope(caller);
    const ticket = await this.dataSource.transaction(async (m) => {
      const ticket = await this.lockTicket(m, ticket_id);
      if (!ticket || !canSee(scope, ticket)) throw new NotFoundException('Ticket not found');
      if (ticket.assignee_id) throw AppException.conflict(ERROR_CODE.TICKET_ALREADY_ASSIGNED);
      if (
        !scope.is_manager &&
        !(ticket.team_id !== null && scope.team_ids.includes(ticket.team_id))
      ) {
        throw AppException.forbidden(ERROR_CODE.HELPDESK_NOT_TEAM_MEMBER);
      }
      await this.assertAgentCapacity(m, scope.user.id);

      ticket.assignee_id = scope.user.id;
      if (ticket.status === TICKET_STATUS.NEW) {
        await this.setStatus(m, ticket, TICKET_STATUS.OPEN, this.agent(scope));
      }
      await m.save(ticket);
      await this.event(m, ticket.id, this.agent(scope), TICKET_EVENT.ASSIGNED, {
        from: null,
        to: scope.user.id,
        how: 'picked',
      });
      return ticket;
    });
    return ticket;
  }

  /** Put your ticket back in the team queue. */
  async release(caller: HelpdeskCaller, ticket_id: number, reason?: string) {
    const scope = await this.scope(caller);
    return this.dataSource.transaction(async (m) => {
      const ticket = await this.lockTicket(m, ticket_id);
      if (!ticket || !canSee(scope, ticket)) throw new NotFoundException('Ticket not found');
      if (ticket.assignee_id !== scope.user.id) {
        throw AppException.forbidden(ERROR_CODE.TICKET_NOT_ASSIGNED_TO_YOU);
      }
      ticket.assignee_id = null;
      await m.save(ticket);
      await this.event(m, ticket.id, this.agent(scope), TICKET_EVENT.UNASSIGNED, {
        from: scope.user.id,
        reason: reason ?? null,
      });
      return ticket;
    });
  }

  /** Public reply (moves the ticket along, stops the first-response clock) or internal note. */
  async replyAsAgent(
    caller: HelpdeskCaller,
    ticket_id: number,
    dto: AgentReplyDto,
    files: Express.Multer.File[]
  ) {
    const scope = await this.scope(caller);
    const { ticket, message } = await this.inTransaction(async (qr) => {
      const m = qr.manager;
      const ticket = await this.lockTicket(m, ticket_id);
      if (!ticket || !canSee(scope, ticket)) throw new NotFoundException('Ticket not found');
      if (!canWork(scope, ticket))
        throw AppException.forbidden(ERROR_CODE.TICKET_NOT_ASSIGNED_TO_YOU);

      const internal = dto.is_internal ?? false;
      if (!internal) {
        if (ticket.status === TICKET_STATUS.CLOSED)
          throw AppException.conflict(ERROR_CODE.TICKET_CLOSED);
        const now = new Date();
        if (!ticket.first_response_at) {
          ticket.first_response_at = now;
          await this.event(m, ticket.id, this.agent(scope), TICKET_EVENT.FIRST_RESPONSE, {
            breached: ticket.first_response_breached_at !== null,
          });
        }
        ticket.last_agent_reply_at = now;
        const next =
          dto.status ??
          (ticket.status === TICKET_STATUS.NEW || ticket.status === TICKET_STATUS.OPEN
            ? TICKET_STATUS.IN_PROGRESS
            : ticket.status);
        if (next !== ticket.status) await this.setStatus(m, ticket, next, this.agent(scope));
        await m.save(ticket);
      }
      const message = await this.addMessage(
        qr,
        ticket,
        dto.body,
        internal,
        this.agent(scope),
        files
      );
      return { ticket, message };
    });
    if (!message.is_internal) await this.notifier.agentReplied(ticket, message.body, scope.user);
    if (ticket.status === TICKET_STATUS.RESOLVED) await this.notifier.resolved(ticket);
    return message;
  }

  async changeStatus(caller: HelpdeskCaller, ticket_id: number, dto: ChangeStatusDto) {
    const scope = await this.scope(caller);
    const ticket = await this.dataSource.transaction(async (m) => {
      const ticket = await this.lockTicket(m, ticket_id);
      if (!ticket || !canSee(scope, ticket)) throw new NotFoundException('Ticket not found');
      if (!canWork(scope, ticket))
        throw AppException.forbidden(ERROR_CODE.TICKET_NOT_ASSIGNED_TO_YOU);
      const wasEnded =
        ticket.status === TICKET_STATUS.RESOLVED || ticket.status === TICKET_STATUS.CLOSED;
      if (wasEnded && dto.status === TICKET_STATUS.OPEN) {
        await this.reopen(m, ticket, this.agent(scope), dto.reason ?? null);
      } else {
        await this.setStatus(m, ticket, dto.status, this.agent(scope), dto.reason);
      }
      return m.save(ticket);
    });
    if (ticket.status === TICKET_STATUS.RESOLVED) await this.notifier.resolved(ticket);
    return ticket;
  }

  /** Priority, category, tags. A new priority recomputes the SLA deadlines. */
  async updateAsAgent(caller: HelpdeskCaller, ticket_id: number, dto: AgentUpdateTicketDto) {
    const scope = await this.scope(caller);
    return this.dataSource.transaction(async (m) => {
      const ticket = await this.lockTicket(m, ticket_id);
      if (!ticket || !canSee(scope, ticket)) throw new NotFoundException('Ticket not found');
      if (!canWork(scope, ticket))
        throw AppException.forbidden(ERROR_CODE.TICKET_NOT_ASSIGNED_TO_YOU);
      const actor = this.agent(scope);

      if (dto.priority && dto.priority !== ticket.priority) {
        await this.event(m, ticket.id, actor, TICKET_EVENT.PRIORITY_CHANGED, {
          from: ticket.priority,
          to: dto.priority,
        });
        ticket.priority = dto.priority;
        await this.sla.apply(m, ticket, ticket.created_at);
      }
      if (dto.category && dto.category !== ticket.category) {
        await this.event(m, ticket.id, actor, TICKET_EVENT.CATEGORY_CHANGED, {
          from: ticket.category,
          to: dto.category,
        });
        ticket.category = dto.category;
      }
      if (dto.tag_ids) {
        const tags = dto.tag_ids.length
          ? await m.find(TicketTag, { where: { id: In(dto.tag_ids) } })
          : [];
        if (tags.length !== dto.tag_ids.length) throw new NotFoundException('Tag not found');
        const before = await m
          .createQueryBuilder()
          .relation(Ticket, 'tags')
          .of(ticket.id)
          .loadMany<TicketTag>();
        ticket.tags = tags;
        await this.event(m, ticket.id, actor, TICKET_EVENT.TAGS_CHANGED, {
          from: before.map((t) => t.name),
          to: tags.map((t) => t.name),
        });
      }
      await m.save(ticket);
      return m.findOneOrFail(Ticket, { where: { id: ticket.id }, relations: ['tags'] });
    });
  }

  /**
   * Hand it up: to another team and/or a specific agent of that team,
   * optionally raising the priority. The reason is required.
   */
  async escalate(caller: HelpdeskCaller, ticket_id: number, dto: EscalateTicketDto) {
    const scope = await this.scope(caller);
    const ticket = await this.dataSource.transaction(async (m) => {
      const ticket = await this.lockTicket(m, ticket_id);
      if (!ticket || !canSee(scope, ticket)) throw new NotFoundException('Ticket not found');
      if (!canWork(scope, ticket))
        throw AppException.forbidden(ERROR_CODE.TICKET_NOT_ASSIGNED_TO_YOU);
      if (!UNRESOLVED_STATUSES.includes(ticket.status)) {
        throw AppException.conflict(ERROR_CODE.TICKET_STATUS_TRANSITION_INVALID, {
          from: ticket.status,
          to: 'escalated',
        });
      }
      const from = {
        team_id: ticket.team_id,
        assignee_id: ticket.assignee_id,
        priority: ticket.priority,
      };

      if (dto.team) ticket.team_id = await this.teamId(m, dto.team);
      if (dto.assignee_id !== undefined) {
        if (dto.assignee_id !== null)
          await this.assertTeamMember(m, dto.assignee_id, ticket.team_id);
        ticket.assignee_id = dto.assignee_id;
      } else if (dto.team && ticket.team_id !== from.team_id) {
        // New team, nobody there has it yet: back to that team's queue.
        ticket.assignee_id = null;
      }
      if (dto.priority && dto.priority !== ticket.priority) {
        ticket.priority = dto.priority;
        await this.sla.apply(m, ticket, ticket.created_at);
      }
      ticket.escalation_level += 1;
      await m.save(ticket);
      await this.event(m, ticket.id, this.agent(scope), TICKET_EVENT.ESCALATED, {
        reason: dto.reason,
        level: ticket.escalation_level,
        from,
        to: { team_id: ticket.team_id, assignee_id: ticket.assignee_id, priority: ticket.priority },
      });
      return ticket;
    });
    if (ticket.assignee_id && ticket.assignee_id !== scope.user.id)
      await this.notifier.assigned(ticket);
    return ticket;
  }

  /**
   * Leads assign within their team; managers anywhere (also changing the
   * team). The assignee must be an active member of the ticket's team — a
   * customer or an outsider can never be handed a ticket.
   */
  async assign(caller: HelpdeskCaller, ticket_id: number, dto: AssignTicketDto) {
    const scope = await this.scope(caller);
    const ticket = await this.dataSource.transaction(async (m) => {
      const ticket = await this.lockTicket(m, ticket_id);
      if (!ticket || !canSee(scope, ticket)) throw new NotFoundException('Ticket not found');
      if (!canAssign(scope, ticket))
        throw AppException.forbidden(ERROR_CODE.HELPDESK_LEAD_REQUIRED);
      const actor = this.agent(scope);

      if (dto.team !== undefined) {
        if (!scope.is_manager) throw AppException.forbidden(ERROR_CODE.HELPDESK_LEAD_REQUIRED);
        const team_id = await this.teamId(m, dto.team);
        if (team_id !== ticket.team_id) {
          await this.event(m, ticket.id, actor, TICKET_EVENT.TEAM_CHANGED, {
            from: ticket.team_id,
            to: team_id,
          });
          ticket.team_id = team_id;
          await this.sla.apply(m, ticket, ticket.created_at);
          if (dto.assignee_id === undefined) ticket.assignee_id = null;
        }
      }
      if (dto.assignee_id !== undefined && dto.assignee_id !== ticket.assignee_id) {
        if (dto.assignee_id !== null) {
          await this.assertTeamMember(m, dto.assignee_id, ticket.team_id);
          await this.assertAgentCapacity(m, dto.assignee_id);
        }
        await this.event(
          m,
          ticket.id,
          actor,
          dto.assignee_id === null ? TICKET_EVENT.UNASSIGNED : TICKET_EVENT.ASSIGNED,
          { from: ticket.assignee_id, to: dto.assignee_id, reason: dto.reason ?? null }
        );
        ticket.assignee_id = dto.assignee_id;
      }
      return m.save(ticket);
    });
    if (ticket.assignee_id && ticket.assignee_id !== scope.user.id)
      await this.notifier.assigned(ticket);
    return ticket;
  }

  /** Opened by staff for a customer (phone, email…); the agent keeps it if they can. */
  async createForCustomer(
    caller: HelpdeskCaller,
    dto: CreateTicketForCustomerDto,
    files: Express.Multer.File[]
  ) {
    const scope = await this.scope(caller);
    const customer = await this.dataSource.manager.findOne(User, {
      where: { id: dto.customer_id },
    });
    if (!customer) throw new NotFoundException('Customer not found');
    if (dto.organization_id) {
      const member = await this.dataSource.manager.exists(OrganizationMember, {
        where: { organization_id: dto.organization_id, user_id: customer.id },
      });
      if (!member) throw new NotFoundException('Customer is not a member of this organization');
    }
    return this.create({
      dto,
      customer_id: customer.id,
      organization_id: dto.organization_id ?? null,
      channel: dto.channel ?? TICKET_CHANNEL.BACKOFFICE,
      actor: this.agent(scope),
      files,
      assignTo: scope,
    });
  }

  // ═══ Managers ══════════════════════════════════════════════════════

  /**
   * Duplicates of one request: the sources close and point to the target,
   * which keeps the conversation. Same customer only.
   */
  async merge(caller: HelpdeskCaller, dto: MergeTicketsDto) {
    if (dto.source_ticket_ids.includes(dto.target_ticket_id)) {
      throw AppException.badRequest(ERROR_CODE.TICKET_MERGE_INVALID);
    }
    const scope = await this.scope(caller);
    return this.dataSource.transaction(async (m) => {
      const ids = [dto.target_ticket_id, ...dto.source_ticket_ids].sort((a, b) => a - b);
      // Lock in id order so two concurrent merges can't deadlock.
      const tickets = await m.find(Ticket, {
        where: { id: In(ids) },
        order: { id: 'ASC' },
        lock: { mode: 'pessimistic_write' },
      });
      if (tickets.length !== ids.length) throw new NotFoundException('Ticket not found');
      const target = tickets.find((t) => t.id === dto.target_ticket_id) as Ticket;
      const sources = tickets.filter((t) => t.id !== target.id);
      if (
        target.merged_into_ticket_id ||
        target.status === TICKET_STATUS.CLOSED ||
        sources.some((s) => s.customer_id !== target.customer_id || s.merged_into_ticket_id)
      ) {
        throw AppException.badRequest(ERROR_CODE.TICKET_MERGE_INVALID);
      }
      const actor = this.agent(scope);
      const now = new Date();
      for (const source of sources) {
        source.merged_into_ticket_id = target.id;
        source.status = TICKET_STATUS.CLOSED;
        source.closed_at = now;
        source.sla_paused_at = null;
        await m.save(source);
        await this.event(m, source.id, actor, TICKET_EVENT.MERGED, { into: target.id });
      }
      await this.event(m, target.id, actor, TICKET_EVENT.MERGED, {
        from: sources.map((s) => s.id),
      });
      return target;
    });
  }

  /** Counts for the support dashboard. */
  async stats() {
    const rows = await this.ticketRepository
      .createQueryBuilder('t')
      .select('t.status', 'status')
      .addSelect('COUNT(*)::int', 'count')
      .groupBy('t.status')
      .getRawMany<{ status: TicketStatus; count: number }>();
    const breached = await this.ticketRepository
      .createQueryBuilder('t')
      .where('t.status IN (:...open)', { open: UNRESOLVED_STATUSES })
      .andWhere(
        '(t.first_response_breached_at IS NOT NULL OR t.resolution_breached_at IS NOT NULL)'
      )
      .getCount();
    const unassigned = await this.ticketRepository
      .createQueryBuilder('t')
      .where('t.status IN (:...open)', { open: UNRESOLVED_STATUSES })
      .andWhere('t.assignee_id IS NULL')
      .getCount();
    return {
      by_status: Object.fromEntries(rows.map((r) => [r.status, r.count])),
      open_breached: breached,
      open_unassigned: unassigned,
    };
  }

  // ═══ Lifecycle (cron) ══════════════════════════════════════════════

  /** Resolved and untouched for HELPDESK_AUTO_CLOSE_DAYS → closed by the system. */
  async autoCloseResolved(): Promise<number> {
    const days = this.configService.getOrThrow<number>('HELPDESK_AUTO_CLOSE_DAYS');
    if (days <= 0) return 0;
    const cutoff = new Date(Date.now() - days * 86_400_000);
    const due = await this.ticketRepository
      .createQueryBuilder('t')
      .select('t.id', 'id')
      .where('t.status = :resolved AND t.resolved_at <= :cutoff', {
        resolved: TICKET_STATUS.RESOLVED,
        cutoff,
      })
      .limit(200)
      .getRawMany<{ id: string }>();
    for (const { id } of due) {
      await this.dataSource.transaction(async (m) => {
        const ticket = await this.lockTicket(m, Number(id));
        if (ticket?.status !== TICKET_STATUS.RESOLVED) return;
        await this.setStatus(
          m,
          ticket,
          TICKET_STATUS.CLOSED,
          { id: null, type: ACTOR_TYPE.SYSTEM },
          'auto_close'
        );
        await m.save(ticket);
      });
    }
    return due.length;
  }

  // ═══ Internals ═════════════════════════════════════════════════════

  private async create(args: {
    dto: CreateTicketDto;
    customer_id: number;
    organization_id?: number | null;
    channel: TicketChannel;
    actor: { id: number | null; type: ActorType };
    files: Express.Multer.File[];
    assignTo?: AgentScope;
  }) {
    const { dto, customer_id, channel, actor, files, assignTo } = args;
    const organization_id = args.organization_id ?? null;
    const ticket = await this.inTransaction(async (qr) => {
      const m = qr.manager;
      // Serialise one requester's creates so the open-ticket cap holds. An
      // organization shares one cap across its members.
      const capKey = organization_id !== null ? `org:${organization_id}` : `user:${customer_id}`;
      await m.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`helpdesk:${capKey}`]);
      const max = this.configService.getOrThrow<number>('HELPDESK_MAX_OPEN_PER_CUSTOMER');
      const open = await m.count(Ticket, {
        where: {
          ...(organization_id !== null
            ? { organization_id }
            : { customer_id, organization_id: IsNull() }),
          status: In([...UNRESOLVED_STATUSES]),
        },
      });
      if (open >= max) throw AppException.conflict(ERROR_CODE.TICKET_LIMIT_REACHED, { max });

      const routing = CATEGORY_ROUTING[dto.category];
      const [{ seq }] = await m.query(`SELECT nextval('ticket_number_seq') AS seq`);
      const ticket = m.create(Ticket, {
        public_id: `TKT-${String(seq).padStart(6, '0')}`,
        subject: dto.subject,
        description: dto.description,
        category: dto.category,
        priority: routing.priority,
        channel,
        customer_id,
        organization_id,
        status: TICKET_STATUS.NEW,
        reference_type: dto.reference_type ?? null,
        reference_id: dto.reference_id ?? null,
        team_id: await this.teamIdOrDefault(m, routing.team),
      });
      await m.save(ticket);
      await this.sla.apply(m, ticket, new Date());

      if (
        assignTo &&
        ticket.team_id !== null &&
        (assignTo.is_manager || assignTo.team_ids.includes(ticket.team_id))
      ) {
        ticket.assignee_id = assignTo.user.id;
        ticket.status = TICKET_STATUS.OPEN;
      }
      await m.save(ticket);

      await this.event(m, ticket.id, actor, TICKET_EVENT.CREATED, {
        channel,
        category: ticket.category,
        priority: ticket.priority,
        team_id: ticket.team_id,
        organization_id,
      });
      if (ticket.assignee_id) {
        await this.event(m, ticket.id, actor, TICKET_EVENT.ASSIGNED, {
          from: null,
          to: ticket.assignee_id,
          how: 'creator',
        });
      }
      await this.attach(qr, files, ENTITES_TYPES.TICKET, ticket.id);
      return ticket;
    });
    return actor.type === ACTOR_TYPE.CUSTOMER ? project(ticket, CUSTOMER_FIELDS) : ticket;
  }

  private async addMessage(
    qr: QueryRunner,
    ticket: Ticket,
    body: string,
    is_internal: boolean,
    actor: { id: number | null; type: ActorType },
    files: Express.Multer.File[]
  ) {
    const message = await qr.manager.save(
      qr.manager.create(TicketMessage, {
        ticket_id: ticket.id,
        author_id: actor.id,
        author_type: actor.type,
        body,
        is_internal,
      })
    );
    await this.event(
      qr.manager,
      ticket.id,
      actor,
      is_internal ? TICKET_EVENT.NOTE_ADDED : TICKET_EVENT.MESSAGE_ADDED,
      {
        message_id: message.id,
      }
    );
    await this.attach(qr, files, ENTITES_TYPES.TICKET_MESSAGE, message.id);
    return message;
  }

  /** Validated transition + timestamps + SLA pause bookkeeping + event. */
  private async setStatus(
    m: EntityManager,
    ticket: Ticket,
    to: TicketStatus,
    actor: { id: number | null; type: ActorType },
    reason?: string
  ) {
    const from = ticket.status;
    if (from === to) return;
    if (!STATUS_TRANSITIONS[from].includes(to)) {
      throw AppException.conflict(ERROR_CODE.TICKET_STATUS_TRANSITION_INVALID, { from, to });
    }
    const now = new Date();
    this.sla.onStatusChange(ticket, from, to, now);
    ticket.status = to;
    if (to === TICKET_STATUS.RESOLVED) ticket.resolved_at = now;
    if (to === TICKET_STATUS.CLOSED) ticket.closed_at = now;
    await this.event(m, ticket.id, actor, TICKET_EVENT.STATUS_CHANGED, {
      from,
      to,
      reason: reason ?? null,
    });
  }

  /** Back to open with a fresh resolution clock. */
  private async reopen(
    m: EntityManager,
    ticket: Ticket,
    actor: { id: number | null; type: ActorType },
    reason: string | null
  ) {
    const from = ticket.status;
    ticket.status = TICKET_STATUS.OPEN;
    ticket.resolved_at = null;
    ticket.closed_at = null;
    await this.sla.restartResolution(m, ticket, new Date());
    await this.event(m, ticket.id, actor, TICKET_EVENT.REOPENED, { from, reason });
  }

  private async attach(
    qr: QueryRunner,
    files: Express.Multer.File[] | undefined,
    entity_type: string,
    entity_id: number
  ) {
    if (!files?.length) return;
    const options = getMultipleFileOptions(
      files,
      `helpdesk/${entity_type}/${entity_id}`,
      entity_type,
      String(entity_id)
    );
    await this.filesService.createFiles(options, qr);
  }

  private async withAttachments<T extends { data: TicketMessage[] }>(page: T) {
    const data = await Promise.all(
      page.data.map(async (message) => ({
        ...message,
        attachments: await this.filesService.getFileUrlsByEntity(
          ENTITES_TYPES.TICKET_MESSAGE,
          String(message.id)
        ),
      }))
    );
    return { ...page, data };
  }

  private event(
    m: EntityManager,
    ticket_id: number,
    actor: { id: number | null; type: ActorType },
    type: TicketEventType,
    metadata: Record<string, any> | null
  ) {
    return m.insert(TicketEvent, {
      ticket_id,
      actor_id: actor.id,
      actor_type: actor.type,
      type,
      metadata,
    });
  }

  private agent(scope: AgentScope) {
    return { id: scope.user.id, type: ACTOR_TYPE.AGENT };
  }

  private async lockOwned(m: EntityManager, requester: Requester, ticket_id: number) {
    const ticket = await this.lockTicket(m, ticket_id);
    if (!ticket || !owns(requester, ticket)) throw new NotFoundException('Ticket not found');
    return ticket;
  }

  private lockTicket(m: EntityManager, ticket_id: number) {
    return m.findOne(Ticket, { where: { id: ticket_id }, lock: { mode: 'pessimistic_write' } });
  }

  private async getVisible(scope: AgentScope, ticket_id: number) {
    const ticket = await this.ticketRepository.findOne({ where: { id: ticket_id } });
    if (!ticket || !canSee(scope, ticket)) throw new NotFoundException('Ticket not found');
    return ticket;
  }

  private async assertTeamMember(m: EntityManager, user_id: number, team_id: number | null) {
    const member =
      team_id !== null &&
      (await m.exists(TeamMember, { where: { user_id, team_id, is_active: true } }));
    if (!member)
      throw AppException.badRequest(ERROR_CODE.HELPDESK_ASSIGNEE_NOT_IN_TEAM, { user_id, team_id });
  }

  private async assertAgentCapacity(m: EntityManager, user_id: number) {
    const max = this.configService.getOrThrow<number>('HELPDESK_MAX_OPEN_PER_AGENT');
    const open = await m.count(Ticket, {
      where: { assignee_id: user_id, status: In([...UNRESOLVED_STATUSES]) },
    });
    if (open >= max) throw AppException.conflict(ERROR_CODE.AGENT_TICKET_LIMIT_REACHED, { max });
  }

  private async teamId(m: EntityManager, slug: string) {
    const team = await m.findOne(Team, { where: { slug, is_active: true }, select: ['id'] });
    if (!team) throw new NotFoundException(`Team '${slug}' not found`);
    return team.id;
  }

  private async teamIdOrDefault(m: EntityManager, slug: string) {
    const teams = await m.find(Team, {
      where: { slug: In([slug, DEFAULT_SUPPORT_TEAM]), is_active: true },
      select: ['id', 'slug'],
    });
    return (teams.find((t) => t.slug === slug) ?? teams[0])?.id ?? null;
  }

  private async inTransaction<T>(work: (qr: QueryRunner) => Promise<T>): Promise<T> {
    const qr = this.dataSource.createQueryRunner();
    await qr.connect();
    await qr.startTransaction();
    try {
      const result = await work(qr);
      await qr.commitTransaction();
      return result;
    } catch (error) {
      await qr.rollbackTransaction();
      throw error;
    } finally {
      await qr.release();
    }
  }
}
