import { NumericTimestampedEntity } from 'src/database/base.entity';
import { Column, Entity } from 'typeorm';

@Entity({ name: 'ticket_tags' })
export class TicketTag extends NumericTimestampedEntity {
  @Column({ type: 'varchar', length: 50, unique: true })
  name: string;

  /** #rrggbb */
  @Column({ type: 'varchar', length: 7, nullable: true })
  color: string | null;
}
