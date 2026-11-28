import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TeamMember } from '../entities/team-member.entity';
import { TEAM_MEMBER_ROLE } from '../types/team-member.type';
import { User } from 'src/modules/identity/users/entities/user.entity';

@Injectable()
export class TeamMemberActionGuard implements CanActivate {
  constructor(
    @InjectRepository(TeamMember)
    private readonly teamMemberRepo: Repository<TeamMember>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user as User;

    const team_id = Number(request.params.team_id);
    const member_id = Number(request.params.member_id);

    if (!user?.id) {
      throw new ForbiddenException('Authenticated user not found');
    }

    if (!team_id || !member_id) {
      throw new ForbiddenException('Invalid team or member id');
    }

    const targetMember = await this.teamMemberRepo.findOne({
      where: {
        id: member_id,
        team_id,
      },
    });

    if (!targetMember) {
      throw new NotFoundException(
        `Team member #${member_id} not found in team #${team_id}`,
      );
    }

    const currentUserMembership = await this.teamMemberRepo.findOne({
      where: {
        team_id,
        user_id: user.id,
        is_active: true,
      },
    });

    const isSelfAction = targetMember.user_id === user.id;
    const isLead = currentUserMembership?.role === TEAM_MEMBER_ROLE.LEAD;

    if (!isLead && !isSelfAction) {
      throw new ForbiddenException(
        'You are not allowed to manage this team member',
      );
    }

    request.teamMemberGuardContext = {
      currentUserMembership,
      targetMember,
      isLead,
      isSelfAction,
      team_id,
      member_id,
    };

    return true;
  }
}
