import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Paginate, type PaginateQuery } from 'nestjs-paginate';
import { AppTeamsService } from './app-teams.service';
import { AddTeamMemberDto } from './dto/add-team-member.dto';
import { CreateTeamDto } from './dto/create-team.dto';
import { UpdateTeamDto } from './dto/update-team.dto';
import { UpdateTeamMemberDto } from './dto/update-team-member.dto';
import { ACTION, RESSOURCE } from 'src/modules/identity/auth/types/auth.types';
import { Permissions } from 'src/common/decorator/permissions.decorator';
import { TeamMemberActionGuard } from './guard/teams.gaurd';

@Controller('teams')
export class AppTeamsController {
  constructor(private readonly appTeamsService: AppTeamsService) {}

  @Permissions([{ resource: RESSOURCE.teams, actions: [ACTION.read] }])
  @Get()
  async getTeams(@Paginate() query: PaginateQuery) {
    return await this.appTeamsService.getTeams(query);
  }

  @Permissions([{ resource: RESSOURCE.teams, actions: [ACTION.create] }])
  @Post()
  async createTeam(@Body() dto: CreateTeamDto) {
    return await this.appTeamsService.createTeam(dto);
  }

  @Permissions([{ resource: RESSOURCE.teams, actions: [ACTION.read] }])
  @Get(':id')
  async findTeamById(@Param('id', ParseIntPipe) id: number) {
    return await this.appTeamsService.findTeamById(id);
  }

  @Permissions([{ resource: RESSOURCE.teams, actions: [ACTION.update] }])
  @Patch(':id')
  async updateTeam(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTeamDto,
  ) {
    return await this.appTeamsService.updateTeam(id, dto);
  }

  @Permissions([{ resource: RESSOURCE.teams, actions: [ACTION.delete] }])
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteTeam(@Param('id', ParseIntPipe) id: number) {
    return await this.appTeamsService.deleteTeam(id);
  }

  @Permissions([{ resource: RESSOURCE.team_members, actions: [ACTION.read] }])
  @Get(':team_id/members')
  async getTeamsMembers(
    @Param('team_id', ParseIntPipe) team_id: number,
    @Paginate() query: PaginateQuery,
  ) {
    return await this.appTeamsService.getTeamsMembers(team_id, query);
  }

  @Get(':team_id/members/:member_id')
  async getTeamMemberById(
    @Param('team_id', ParseIntPipe) team_id: number,
    @Param('member_id', ParseIntPipe) member_id: number,
  ) {
    return await this.appTeamsService.getTeamMemberById(team_id, member_id);
  }

  @Permissions([
    { resource: RESSOURCE.team_members, actions: [ACTION.create] },
    {
      resource: RESSOURCE.admin,
      actions: [ACTION.create],
    },
  ])
  @Post(':team_id/members')
  async addTeamMember(
    @Param('team_id', ParseIntPipe) team_id: number,
    @Body() dto: AddTeamMemberDto,
  ) {
    return await this.appTeamsService.addTeamMember(team_id, dto);
  }

  @UseGuards(TeamMemberActionGuard)
  @Patch(':team_id/members/:member_id')
  async updateTeamMember(
    @Param('team_id', ParseIntPipe) team_id: number,
    @Param('member_id', ParseIntPipe) member_id: number,
    @Body() dto: UpdateTeamMemberDto,
    @Req() req: any,
  ) {
    return await this.appTeamsService.updateTeamMember(
      team_id,
      member_id,
      dto,
      req.user,
      req.teamMemberGuardContext,
    );
  }

  @UseGuards(TeamMemberActionGuard)
  @Delete(':team_id/members/:member_id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeTeamMember(
    @Param('team_id', ParseIntPipe) team_id: number,
    @Param('member_id', ParseIntPipe) member_id: number,
    @Req() req: any,
  ) {
    return await this.appTeamsService.removeTeamMember(
      team_id,
      member_id,
      req.user,
      req.teamMemberGuardContext,
    );
  }

  @Permissions([
    { resource: RESSOURCE.team_members, actions: [ACTION.update] },
    {
      resource: RESSOURCE.admin,
      actions: [ACTION.update],
    },
  ])
  @Patch('admin/:team_id/members/:member_id')
  async updateTeamMemberByAdmin(
    @Param('team_id', ParseIntPipe) team_id: number,
    @Param('member_id', ParseIntPipe) member_id: number,
    @Body() dto: UpdateTeamMemberDto,
  ) {
    return await this.appTeamsService.updateTeamMemberByAdmin(
      team_id,
      member_id,
      dto,
    );
  }

  @Permissions([
    { resource: RESSOURCE.team_members, actions: [ACTION.delete] },
    {
      resource: RESSOURCE.admin,
      actions: [ACTION.delete],
    },
  ])
  @Delete('admin/:team_id/members/:member_id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async removeTeamMemberByAdmin(
    @Param('team_id', ParseIntPipe) team_id: number,
    @Param('member_id', ParseIntPipe) member_id: number,
  ) {
    return await this.appTeamsService.removeTeamMemberByAdmin(
      team_id,
      member_id,
    );
  }
}
