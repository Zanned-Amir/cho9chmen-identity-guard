import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { PaginateQuery, Paginated, paginate } from 'nestjs-paginate';
import { Repository } from 'typeorm';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { Team } from './entities/team.entity';
import { TeamMember } from './entities/team-member.entity';
import { CreateTeamDto } from './dto/create-team.dto';
import { UpdateTeamDto } from './dto/update-team.dto';
import { AddTeamMemberDto } from './dto/add-team-member.dto';
import { UpdateTeamMemberDto } from './dto/update-team-member.dto';
import {
  teamMembersPaginateConfig,
  teamsPaginateConfig,
} from './pagination/teams.pagination';
import { TEAM_MEMBER_ROLE } from './types/team-member.type';

@Injectable()
export class AppTeamsService {
  constructor(
    @InjectRepository(Team)
    private readonly teamRepo: Repository<Team>,

    @InjectRepository(TeamMember)
    private readonly teamMemberRepo: Repository<TeamMember>,

    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  async getTeams(query: PaginateQuery): Promise<Paginated<Team>> {
    return await paginate(query, this.teamRepo, teamsPaginateConfig);
  }

  async createTeam(dto: CreateTeamDto): Promise<Team> {
    const exists = await this.teamRepo.findOne({
      where: [{ name: dto.name }, { slug: dto.slug }],
    });

    if (exists) {
      throw new ConflictException('Team name or slug already exists');
    }

    const team = this.teamRepo.create({
      name: dto.name,
      slug: dto.slug,
      description: dto.description ?? null,
      is_active: dto.is_active ?? true,
    });

    return await this.teamRepo.save(team);
  }

  async findTeamById(id: number): Promise<Team> {
    const team = await this.teamRepo.findOne({
      where: { id },
      relations: ['members', 'members.user'],
    });

    if (!team) {
      throw new NotFoundException(`Team ${id} not found`);
    }

    return team;
  }

  async updateTeam(id: number, dto: UpdateTeamDto): Promise<Team> {
    const team = await this.teamRepo.findOne({ where: { id } });

    if (!team) {
      throw new NotFoundException(`Team #${id} not found`);
    }

    if (dto.name || dto.slug) {
      const duplicate = await this.teamRepo
        .createQueryBuilder('team')
        .where('(team.name = :name OR team.slug = :slug)', {
          name: dto.name ?? team.name,
          slug: dto.slug ?? team.slug,
        })
        .andWhere('team.id != :id', { id })
        .getOne();

      if (duplicate) {
        throw new ConflictException('Team name or slug already exists');
      }
    }

    await this.teamRepo.update(id, {
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.slug !== undefined ? { slug: dto.slug } : {}),
      ...(dto.description !== undefined
        ? { description: dto.description ?? null }
        : {}),
      ...(dto.is_active !== undefined ? { is_active: dto.is_active } : {}),
    });

    return await this.findTeamById(id);
  }

  async deleteTeam(id: number): Promise<void> {
    const team = await this.teamRepo.findOne({ where: { id } });

    if (!team) {
      throw new NotFoundException(`Team ${id} not found`);
    }

    await this.teamRepo.softDelete(id);
  }

  async getTeamMemberById(
    team_id: number,
    member_id: number,
  ): Promise<TeamMember> {
    await this.assertTeamExists(team_id);

    const member = await this.teamMemberRepo.findOne({
      where: { id: member_id, team_id },
      relations: ['team', 'user'],
    });

    if (!member) {
      throw new NotFoundException(
        `Team member ${member_id} not found in team ${team_id}`,
      );
    }
    return member;
  }

  async getTeamsMembers(
    team_id: number,
    query: PaginateQuery,
  ): Promise<Paginated<TeamMember>> {
    await this.assertTeamExists(team_id);

    const qb = this.teamMemberRepo
      .createQueryBuilder('team_member')
      .leftJoinAndSelect('team_member.team', 'team')
      .leftJoinAndSelect('team_member.user', 'user')
      .where('team_member.team_id = :team_id', { team_id });

    return await paginate(query, qb, teamMembersPaginateConfig);
  }

  async addTeamMember(
    team_id: number,
    dto: AddTeamMemberDto,
  ): Promise<TeamMember> {
    await this.assertTeamExists(team_id);
    await this.assertUserExists(dto.user_id);

    const exists = await this.teamMemberRepo.findOne({
      where: { team_id: team_id, user_id: dto.user_id },
    });

    if (exists) {
      throw new ConflictException(
        `User ${dto.user_id} is already a member of team ${team_id}`,
      );
    }

    const member = this.teamMemberRepo.create({
      team_id: team_id,
      user_id: dto.user_id,
      role: dto.role ?? TEAM_MEMBER_ROLE.MEMBER,
      is_active: dto.is_active ?? true,
    });

    return await this.teamMemberRepo.save(member);
  }

  async updateTeamMember(
    team_id: number,
    member_id: number,
    dto: UpdateTeamMemberDto,
    currentUser: { id: number },
    guardContext?: {
      currentUserMembership?: TeamMember | null;
      targetMember: TeamMember;
      isLead: boolean;
      isSelfAction: boolean;
    },
  ): Promise<TeamMember> {
    await this.assertTeamExists(team_id);

    const member = await this.teamMemberRepo.findOne({
      where: {
        id: member_id,
        team_id,
      },
      relations: ['team', 'user'],
    });

    if (!member) {
      throw new NotFoundException(
        `Team member ${member_id} not found in team ${team_id}`,
      );
    }

    const isSelfAction =
      guardContext?.isSelfAction ?? member.user_id === currentUser.id;
    const isLead = guardContext?.isLead ?? false;

    if (!isLead && !isSelfAction) {
      throw new ConflictException(
        `You cannot update team member ${member_id} in team ${team_id}`,
      );
    }

    if (isSelfAction && dto.role && dto.role !== member.role && !isLead) {
      throw new ConflictException(
        `You cannot change the role of team member ${member_id} in team ${team_id}`,
      );
    }

    await this.teamMemberRepo.update(
      {
        id: member_id,
        team_id,
      },
      {
        ...(dto.role !== undefined ? { role: dto.role } : {}),
        ...(dto.is_active !== undefined ? { is_active: dto.is_active } : {}),
      },
    );

    const updatedMember = await this.teamMemberRepo.findOne({
      where: {
        id: member_id,
        team_id,
      },
      relations: ['team', 'user'],
    });

    if (!updatedMember) {
      throw new NotFoundException(
        `Updated team member #${member_id} not found in team #${team_id}`,
      );
    }

    return updatedMember;
  }

  async removeTeamMember(
    team_id: number,
    member_id: number,
    currentUser: { id: number },
    guardContext?: {
      currentUserMembership?: TeamMember | null;
      targetMember: TeamMember;
      isLead: boolean;
      isSelfAction: boolean;
    },
  ): Promise<void> {
    await this.assertTeamExists(team_id);

    const member = await this.teamMemberRepo.findOne({
      where: { id: member_id, team_id },
    });

    if (!member) {
      throw new NotFoundException(
        `Team member ${member_id} not found in team ${team_id}`,
      );
    }

    const isSelfAction =
      guardContext?.isSelfAction ?? member.user_id === currentUser.id;
    const isLead = guardContext?.isLead ?? false;

    if (!isLead && !isSelfAction) {
      throw new ConflictException(
        `You cannot remove team member ${member_id} from team ${team_id}`,
      );
    }

    if (isSelfAction && member.role === TEAM_MEMBER_ROLE.LEAD) {
      const activeLeadsCount = await this.teamMemberRepo.count({
        where: {
          team_id,
          role: TEAM_MEMBER_ROLE.LEAD,
          is_active: true,
        },
      });

      if (activeLeadsCount <= 1) {
        throw new ConflictException(
          `Team member ${member_id} is the last lead of team ${team_id} and cannot be removed`,
        );
      }
    }

    await this.teamMemberRepo.delete({
      id: member_id,
      team_id,
    });
  }

  async updateTeamMemberByAdmin(
    team_id: number,
    member_id: number,
    dto: UpdateTeamMemberDto,
  ): Promise<TeamMember> {
    await this.assertTeamExists(team_id);

    const member = await this.teamMemberRepo.findOne({
      where: {
        id: member_id,
        team_id,
      },
      relations: ['team', 'user'],
    });

    if (!member) {
      throw new NotFoundException(
        `Team member ${member_id} not found in team ${team_id}`,
      );
    }

    if (dto.role && dto.role !== member.role) {
      if (member.role === TEAM_MEMBER_ROLE.LEAD) {
        const activeLeadsCount = await this.teamMemberRepo.count({
          where: {
            team_id,
            role: TEAM_MEMBER_ROLE.LEAD,
            is_active: true,
          },
        });

        if (activeLeadsCount <= 1) {
          throw new ConflictException(
            `Team member ${member_id} is the last lead of team ${team_id} and cannot have their role changed`,
          );
        }
      }
    }

    await this.teamMemberRepo.update(
      {
        id: member_id,
        team_id,
      },
      {
        ...(dto.role !== undefined ? { role: dto.role } : {}),
        ...(dto.is_active !== undefined ? { is_active: dto.is_active } : {}),
      },
    );

    const updatedMember = await this.teamMemberRepo.findOne({
      where: {
        id: member_id,
        team_id,
      },
      relations: ['team', 'user'],
    });

    if (!updatedMember) {
      throw new NotFoundException(
        `Updated team member ${member_id} not found in team ${team_id}`,
      );
    }

    return updatedMember;
  }

  async removeTeamMemberByAdmin(
    team_id: number,
    member_id: number,
  ): Promise<void> {
    await this.assertTeamExists(team_id);

    const member = await this.teamMemberRepo.findOne({
      where: {
        id: member_id,
        team_id,
      },
    });

    if (!member) {
      throw new NotFoundException(
        `Team member ${member_id} not found in team ${team_id}`,
      );
    }

    if (member.role === TEAM_MEMBER_ROLE.LEAD) {
      const activeLeadsCount = await this.teamMemberRepo.count({
        where: {
          team_id,
          role: TEAM_MEMBER_ROLE.LEAD,
          is_active: true,
        },
      });

      if (activeLeadsCount <= 1) {
        throw new ConflictException(
          `Team member ${member_id} is the last lead of team ${team_id} and cannot be removed`,
        );
      }
    }

    await this.teamMemberRepo.delete({
      id: member_id,
      team_id,
    });
  }
  private async assertTeamExists(team_id: number): Promise<void> {
    const team = await this.teamRepo.findOne({ where: { id: team_id } });

    if (!team) {
      throw new NotFoundException(`Team ${team_id} not found`);
    }
  }

  private async assertUserExists(user_id: number): Promise<void> {
    const user = await this.userRepo.findOne({ where: { id: user_id } });

    if (!user) {
      throw new NotFoundException(`User ${user_id} not found`);
    }
  }
}
