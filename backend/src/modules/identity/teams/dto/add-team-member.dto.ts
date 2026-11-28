import { IsBoolean, IsIn, IsNumber, IsOptional } from 'class-validator';
import {
  TEAM_MEMBER_ROLE,
  type TeamMemberRole,
} from '../types/team-member.type';

export class AddTeamMemberDto {
  @IsNumber()
  user_id: number;

  @IsOptional()
  @IsIn(Object.values(TEAM_MEMBER_ROLE))
  role?: TeamMemberRole;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}
