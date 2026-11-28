import { NumericTimestampedEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { Organization } from 'src/modules/identity/organization/entities/organization.entity';
import { Team } from 'src/modules/identity/teams/entities/team.entity';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { Column, Entity, Index, JoinColumn, JoinTable, ManyToMany, ManyToOne } from 'typeorm';
import {
  TICKET_CATEGORY,
  TICKET_CHANNEL,
  TICKET_PRIORITY,
  TICKET_STATUS,
  type TicketCategory,
  type TicketChannel,
  type TicketPriority,
  type TicketStatus,
} from '../helpdesk.types';
import { SlaPolicy } from './sla-policy.entity';
import { TicketTag } from './ticket-tag.entity';

// Agent queues: by team and status, highest priority first.
@Index('idx_tickets_team_queue', ['team_id', 'status', 'priority'])
@Index('idx_tickets_assignee', ['assignee_id', 'status'])
@Index('idx_tickets_customer', ['customer_id', 'id'])
@Index('idx_tickets_organization', ['organization_id', 'id'])
@Entity({ name: 'tickets' })
export class Ticket extends NumericTimestampedEntity {
  /** TKT-000042, from the ticket_number_seq sequence. */
  @Column({ type: 'varchar', length: 20, unique: true })
  public_id: string;

  @Column({ type: 'varchar', length: 200 })
  subject: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'varchar', length: 20, default: TICKET_STATUS.NEW })
  status: TicketStatus;

  @Column({ type: 'varchar', length: 10, default: TICKET_PRIORITY.MEDIUM })
  priority: TicketPriority;

  @Column({ type: 'varchar', length: 30, default: TICKET_CATEGORY.GENERAL })
  category: TicketCategory;

  @Column({ type: 'varchar', length: 20, default: TICKET_CHANNEL.WEB })
  channel: TicketChannel;

  @Column({ type: 'bigint', transformer: bigint_transformer })
  customer_id: number;

  /**
   * Set when opened for an organization: its members with
   * organization_support:read follow it, not only customer_id (who opened it).
   */
  @Column({ type: 'bigint', nullable: true, transformer: bigint_transformer })
  organization_id: number | null;

  @Column({ type: 'bigint', nullable: true, transformer: bigint_transformer })
  assignee_id: number | null;

  @Column({ type: 'bigint', nullable: true, transformer: bigint_transformer })
  team_id: number | null;

  /** What it's about, e.g. ('invoice', '42'). Free-form, not a foreign key. */
  @Column({ type: 'varchar', length: 50, nullable: true })
  reference_type: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  reference_id: string | null;

  @Column({ type: 'bigint', nullable: true, transformer: bigint_transformer })
  merged_into_ticket_id: number | null;

  /** How many times it was escalated. */
  @Column({ type: 'int', default: 0 })
  escalation_level: number;

  // ── SLA (one per ticket; restarted on reopen) ──────────────────────
  @Column({ type: 'bigint', nullable: true, transformer: bigint_transformer })
  sla_policy_id: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  first_response_due_at: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  resolution_due_at: Date | null;

  /** Set while pending_customer; the deadlines move by the paused time. */
  @Column({ type: 'timestamptz', nullable: true })
  sla_paused_at: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  first_response_breached_at: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  resolution_breached_at: Date | null;

  // ── Lifecycle ──────────────────────────────────────────────────────
  @Column({ type: 'timestamptz', nullable: true })
  first_response_at: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  last_customer_reply_at: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  last_agent_reply_at: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  resolved_at: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  closed_at: Date | null;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'customer_id' })
  customer: User;

  @ManyToOne(() => Organization, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'organization_id' })
  organization: Organization | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'assignee_id' })
  assignee: User | null;

  @ManyToOne(() => Team, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'team_id' })
  team: Team | null;

  @ManyToOne(() => Ticket, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'merged_into_ticket_id' })
  merged_into: Ticket | null;

  @ManyToOne(() => SlaPolicy, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'sla_policy_id' })
  sla_policy: SlaPolicy | null;

  @ManyToMany(() => TicketTag)
  @JoinTable({
    name: 'ticket_tag_map',
    joinColumn: { name: 'ticket_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'tag_id', referencedColumnName: 'id' },
  })
  tags: TicketTag[];
}
