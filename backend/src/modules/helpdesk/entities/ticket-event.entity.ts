import { NumericBaseEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import type { ActorType, TicketEventType } from '../helpdesk.types';
import { Ticket } from './ticket.entity';

/** Append-only timeline; also serves as the assignment history (assigned / team_changed). */
@Index('idx_ticket_events_ticket', ['ticket_id', 'id'])
@Entity({ name: 'ticket_events' })
export class TicketEvent extends NumericBaseEntity {
  @Column({ type: 'bigint', transformer: bigint_transformer })
  ticket_id: number;

  @Column({ type: 'bigint', nullable: true, transformer: bigint_transformer })
  actor_id: number | null;

  @Column({ type: 'varchar', length: 10 })
  actor_type: ActorType;

  @Column({ type: 'varchar', length: 30 })
  type: TicketEventType;

  /** { from, to, reason, … } — ids and values, never whole rows. */
  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, any> | null;

  @CreateDateColumn({ type: 'timestamptz', update: false })
  created_at: Date;

  @ManyToOne(() => Ticket, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ticket_id' })
  ticket: Ticket;
}
