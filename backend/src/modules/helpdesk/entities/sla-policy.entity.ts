import { NumericTimestampedEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { Team } from 'src/modules/identity/teams/entities/team.entity';
import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import type { TicketPriority } from '../helpdesk.types';

/**
 * Deadlines for a priority, optionally for one team. A ticket uses its
 * team's policy for its priority, else the global one (team_id NULL).
 * Calendar time: business hours are not modelled.
 */
@Index('uq_sla_policies_team_priority', ['team_id', 'priority'], {
  unique: true,
  where: '"team_id" IS NOT NULL',
})
@Index('uq_sla_policies_global_priority', ['priority'], {
  unique: true,
  where: '"team_id" IS NULL',
})
@Entity({ name: 'sla_policies' })
export class SlaPolicy extends NumericTimestampedEntity {
  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 10 })
  priority: TicketPriority;

  @Column({ type: 'bigint', nullable: true, transformer: bigint_transformer })
  team_id: number | null;

  @Column({ type: 'int' })
  first_response_minutes: number;

  @Column({ type: 'int' })
  resolution_minutes: number;

  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  @ManyToOne(() => Team, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'team_id' })
  team: Team | null;
}
