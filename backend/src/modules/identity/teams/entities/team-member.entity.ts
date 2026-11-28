import { NumericSoftDeleteEntity } from 'src/database/base.entity';
import { bigint_transformer } from 'src/database/transformers';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { Team } from './team.entity';
import {
  TEAM_MEMBER_ROLE,
  type TeamMemberRole,
} from '../types/team-member.type';

@Entity({
  name: 'app_team_members',
})
@Index(['team_id', 'user_id'], { unique: true })
export class TeamMember extends NumericSoftDeleteEntity {
  @Column({ type: 'bigint', transformer: bigint_transformer })
  team_id: number;

  @Column({ type: 'bigint', transformer: bigint_transformer })
  user_id: number;

  @Column({
    type: 'enum',
    enum: TEAM_MEMBER_ROLE,
    default: TEAM_MEMBER_ROLE.MEMBER,
  })
  role: TeamMemberRole;

  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  @ManyToOne(() => Team, (team) => team.members, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'team_id' })
  team: Team;

  @ManyToOne(() => User, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'user_id' })
  user: User;
}
