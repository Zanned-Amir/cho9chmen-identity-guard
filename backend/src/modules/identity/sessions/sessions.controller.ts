import {
  Body,
  Controller,
  DefaultValuePipe,
  Delete,
  Get,
  Param,
  ParseBoolPipe,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Paginate, type PaginateQuery } from 'nestjs-paginate';
import { CurrentUser } from 'src/common/decorator/current-user.decorator';
import { Permissions } from 'src/common/decorator/permissions.decorator';
import { SessionId } from 'src/common/decorator/session-id.decortor';
import { ACTION, RESSOURCE } from '../auth/types/auth.types';
import type { User } from '../users/entities/user.entity';
import { RevokeSessionDto } from './dto/revoke-session';
import { RevokeSessionGuard } from './guards/revoke-session.guard';
import { SessionsService } from './sessions.service';

@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Permissions([
    { resource: RESSOURCE.session, actions: [ACTION.read, ACTION.manage] },
  ])
  @Get()
  async getSessions(@Paginate() query: PaginateQuery) {
    return await this.sessionsService.getSessions(query);
  }

  @Get('user/me')
  async getMySessions(
    @CurrentUser() user: User,
    @Paginate() query: PaginateQuery,
  ) {
    return await this.sessionsService.getMySessions(user.id, query);
  }

  @Delete('user/me')
  async revokeALLMySessions(
    @CurrentUser() user: User,
    @SessionId() session_id: number,
  ) {
    return await this.sessionsService.revokeALLMySessions(user.id, session_id);
  }

  @Get('user/me/current')
  async getCurrentSession(
    @CurrentUser() user: User,
    @SessionId() session_id: number | null,
  ) {
    return await this.sessionsService.getCurrentSession(user.id, session_id);
  }

  @Get('user/me/:id')
  async getMySession(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return await this.sessionsService.getMySession(user.id, id);
  }

  @UseGuards(RevokeSessionGuard)
  @Delete('user/me/:id')
  async revokeMySession(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return await this.sessionsService.revokeMySession(user.id, id);
  }

  @Permissions([
    { resource: RESSOURCE.session, actions: [ACTION.read, ACTION.manage] },
  ])
  @Get('user/:user_id')
  async getSessionsByUserId(
    @Param('user_id', ParseIntPipe) user_id: number,
    @Paginate() query: PaginateQuery,
  ) {
    return await this.sessionsService.getSessionsByUserId(user_id, query);
  }

  @Permissions([
    { resource: RESSOURCE.session, actions: [ACTION.delete, ACTION.manage] },
  ])
  @Post('user/:user_id/revoke')
  async revokeSessionsByUserId(
    @Param('user_id', ParseIntPipe) user_id: number,
    @Body() dto: RevokeSessionDto,
    @SessionId() session_id: number | null,
    @CurrentUser() actor: User,
  ) {
    return await this.sessionsService.revokeSessionsByUserId(
      user_id,
      dto.revoke_reason,
      {
        include_current_session: dto.include_current_session,
        current_session_id: session_id,
      },
      actor,
    );
  }

  @Permissions([
    { resource: RESSOURCE.session, actions: [ACTION.delete, ACTION.manage] },
  ])
  @Delete('user/:user_id')
  async deleteSessionsByUserId(
    @Param('user_id', ParseIntPipe) user_id: number,
    @Query(
      'include_current_session',
      new DefaultValuePipe(false),
      ParseBoolPipe,
    )
    include_current_session: boolean,
    @SessionId() session_id: number | null,
    @CurrentUser() actor: User,
  ) {
    return await this.sessionsService.deleteSessionsByUserId(
      user_id,
      {
        include_current_session,
        current_session_id: session_id,
      },
      actor,
    );
  }

  @Permissions([
    { resource: RESSOURCE.session, actions: [ACTION.read, ACTION.manage] },
  ])
  @Get(':id')
  async getSessionById(@Param('id', ParseIntPipe) id: number) {
    return await this.sessionsService.getSessionById(id);
  }

  @Permissions([
    { resource: RESSOURCE.session, actions: [ACTION.delete, ACTION.manage] },
  ])
  @UseGuards(RevokeSessionGuard)
  @Post(':id/revoke')
  async revokeSession(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RevokeSessionDto,
    @CurrentUser() actor: User,
  ) {
    return await this.sessionsService.revokeSession(
      id,
      dto.revoke_reason,
      actor,
    );
  }

  @Permissions([
    { resource: RESSOURCE.session, actions: [ACTION.delete, ACTION.manage] },
  ])
  @Post(':id/unrevoke')
  async unrevokeSession(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() actor: User,
  ) {
    return await this.sessionsService.unrevokeSession(id, actor);
  }

  @Permissions([
    { resource: RESSOURCE.session, actions: [ACTION.delete, ACTION.manage] },
  ])
  @UseGuards(RevokeSessionGuard)
  @Delete(':id')
  async deleteSessionById(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() actor: User,
  ) {
    return await this.sessionsService.deleteSessionById(id, actor);
  }

  @Permissions([
    { resource: RESSOURCE.session, actions: [ACTION.delete, ACTION.manage] },
  ])
  @Delete('delete/all')
  async deleteAllSessions(
    @Query(
      'include_current_session',
      new DefaultValuePipe(false),
      ParseBoolPipe,
    )
    include_current_session: boolean,
    @SessionId() session_id: number | null,
    @CurrentUser() actor: User,
  ) {
    return await this.sessionsService.deleteAllSessions(
      {
        include_current_session,
        current_session_id: session_id,
      },
      actor,
    );
  }

  @Permissions([
    { resource: RESSOURCE.session, actions: [ACTION.delete, ACTION.manage] },
  ])
  @Post('revoked/all')
  async revokeAllSessions(
    @Body('include_current_session', new DefaultValuePipe(false), ParseBoolPipe)
    include_current_session: boolean,
    @SessionId()
    session_id: number | null,
    @CurrentUser() actor: User,
  ) {
    return await this.sessionsService.revokeAllSessions(
      {
        include_current_session: include_current_session,
        current_session_id: session_id,
      },
      actor,
    );
  }
}
