import { NumericTimestampedEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import type { ActorType } from '../helpdesk.types';
import { Ticket } from './ticket.entity';

@Index('idx_ticket_messages_ticket', ['ticket_id', 'id'])
@Entity({ name: 'ticket_messages' })
export class TicketMessage extends NumericTimestampedEntity {
  @Column({ type: 'bigint', transformer: bigint_transformer })
  ticket_id: number;

  /** null for system messages. */
  @Column({ type: 'bigint', nullable: true, transformer: bigint_transformer })
  author_id: number | null;

  @Column({ type: 'varchar', length: 10 })
  author_type: ActorType;

  @Column({ type: 'text' })
  body: string;

  /** Agent-only note; never shown to the customer. */
  @Column({ type: 'boolean', default: false })
  is_internal: boolean;

  @Column({ type: 'timestamptz', nullable: true })
  edited_at: Date | null;

  @ManyToOne(() => Ticket, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ticket_id' })
  ticket: Ticket;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'author_id' })
  author: User | null;
}
