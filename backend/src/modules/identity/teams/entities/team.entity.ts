import { NumericSoftDeleteEntity } from 'src/database/base.entity';
import { Column, Entity, Index, OneToMany } from 'typeorm';
import { TeamMember } from './team-member.entity';

@Entity({
  name: 'app_teams',
})
export class Team extends NumericSoftDeleteEntity {
  @Column({ type: 'varchar', unique: true })
  name: string;

  @Column({ type: 'varchar', unique: true })
  slug: string;

  @Column({ type: 'varchar', nullable: true })
  description: string | null;

  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  @OneToMany(() => TeamMember, (teamMember) => teamMember.team)
  members: TeamMember[];
}
