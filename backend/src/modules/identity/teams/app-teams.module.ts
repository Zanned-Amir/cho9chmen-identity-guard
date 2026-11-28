import { Module } from '@nestjs/common';
import { AppTeamsService } from './app-teams.service';
import { AppTeamsController } from './app-teams.controller';
import { TeamMember } from './entities/team-member.entity';
import { Team } from './entities/team.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { TeamMemberActionGuard } from './guard/teams.gaurd';

@Module({
  imports: [TypeOrmModule.forFeature([Team, TeamMember, User])],
  providers: [AppTeamsService, TeamMemberActionGuard],
  controllers: [AppTeamsController],
})
export class AppTeamsModule {}
