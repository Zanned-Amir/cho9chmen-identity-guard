import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager, IsNull } from 'typeorm';
import { SlaPolicy } from './entities/sla-policy.entity';
import { TicketEvent } from './entities/ticket-event.entity';
import type { Ticket } from './entities/ticket.entity';
import {
  ACTOR_TYPE,
  SLA_KIND,
  TICKET_EVENT,
  TICKET_STATUS,
  type TicketStatus,
  UNRESOLVED_STATUSES,
} from './helpdesk.types';

const MINUTE = 60_000;

export interface SlaBreach {
  ticket_id: number;
  kind: (typeof SLA_KIND)[keyof typeof SLA_KIND];
}

/**
 * One SLA per ticket, stored on the ticket. Deadlines come from the policy
 * for its priority (its team's, else the global one), measured from
 * creation; time spent pending_customer pushes them back; reopening
 * restarts the resolution clock.
 */
@Injectable()
export class SlaService {
  constructor(private readonly dataSource: DataSource) {}

  async findPolicy(m: EntityManager, ticket: Pick<Ticket, 'priority' | 'team_id'>) {
    if (ticket.team_id !== null) {
      const own = await m.findOne(SlaPolicy, {
        where: { priority: ticket.priority, team_id: ticket.team_id, is_active: true },
      });
      if (own) return own;
    }
    return m.findOne(SlaPolicy, {
      where: { priority: ticket.priority, team_id: IsNull(), is_active: true },
    });
  }

  /** (Re)compute deadlines from `from`, e.g. creation, or after a priority/team change. */
  async apply(m: EntityManager, ticket: Ticket, from: Date) {
    const policy = await this.findPolicy(m, ticket);
    ticket.sla_policy_id = policy?.id ?? null;
    if (!policy) {
      ticket.first_response_due_at = null;
      ticket.resolution_due_at = null;
      return;
    }
    const now = Date.now();
    if (!ticket.first_response_at) {
      ticket.first_response_due_at = new Date(
        from.getTime() + policy.first_response_minutes * MINUTE
      );
      if (ticket.first_response_due_at.getTime() > now) ticket.first_response_breached_at = null;
    }
    ticket.resolution_due_at = new Date(from.getTime() + policy.resolution_minutes * MINUTE);
    if (ticket.resolution_due_at.getTime() > now) ticket.resolution_breached_at = null;
  }

  /** Reopened: a full resolution window from now. */
  async restartResolution(m: EntityManager, ticket: Ticket, now: Date) {
    const policy = await this.findPolicy(m, ticket);
    ticket.sla_policy_id = policy?.id ?? null;
    ticket.resolution_due_at = policy
      ? new Date(now.getTime() + policy.resolution_minutes * MINUTE)
      : null;
    ticket.resolution_breached_at = null;
    ticket.sla_paused_at = null;
  }

  /** Pause while waiting on the customer; resume by moving the deadlines. */
  onStatusChange(ticket: Ticket, from: TicketStatus, to: TicketStatus, now: Date) {
    if (to === TICKET_STATUS.PENDING_CUSTOMER && !ticket.sla_paused_at) {
      ticket.sla_paused_at = now;
      return;
    }
    if (from === TICKET_STATUS.PENDING_CUSTOMER && ticket.sla_paused_at) {
      const paused = now.getTime() - ticket.sla_paused_at.getTime();
      if (ticket.first_response_due_at && !ticket.first_response_at) {
        ticket.first_response_due_at = new Date(ticket.first_response_due_at.getTime() + paused);
      }
      if (ticket.resolution_due_at) {
        ticket.resolution_due_at = new Date(ticket.resolution_due_at.getTime() + paused);
      }
      ticket.sla_paused_at = null;
    }
  }

  /**
   * Flags deadlines that just passed. Each UPDATE … RETURNING claims its
   * rows atomically, so concurrent runs never report a breach twice.
   */
  async markBreaches(): Promise<SlaBreach[]> {
    return this.dataSource.transaction(async (m) => {
      const open = [...UNRESOLVED_STATUSES];
      const firstResponse: { id: string }[] = await m
        .query(
          `UPDATE tickets SET first_response_breached_at = now()
         WHERE first_response_at IS NULL AND first_response_breached_at IS NULL
           AND first_response_due_at < now() AND sla_paused_at IS NULL AND status = ANY($1)
         RETURNING id`,
          [open]
        )
        .then(([rows]) => rows);
      const resolution: { id: string }[] = await m
        .query(
          `UPDATE tickets SET resolution_breached_at = now()
         WHERE resolved_at IS NULL AND resolution_breached_at IS NULL
           AND resolution_due_at < now() AND sla_paused_at IS NULL AND status = ANY($1)
         RETURNING id`,
          [open]
        )
        .then(([rows]) => rows);

      const breaches: SlaBreach[] = [
        ...firstResponse.map((r) => ({ ticket_id: Number(r.id), kind: SLA_KIND.FIRST_RESPONSE })),
        ...resolution.map((r) => ({ ticket_id: Number(r.id), kind: SLA_KIND.RESOLUTION })),
      ];
      if (breaches.length) {
        await m.insert(
          TicketEvent,
          breaches.map((b) => ({
            ticket_id: b.ticket_id,
            actor_id: null,
            actor_type: ACTOR_TYPE.SYSTEM,
            type: TICKET_EVENT.SLA_BREACHED,
            metadata: { kind: b.kind } as Record<string, any>,
          }))
        );
      }
      return breaches;
    });
  }
}
