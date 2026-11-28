import { Body, Controller, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { Paginate, type PaginateQuery } from 'nestjs-paginate';
import { CurrentUser } from 'src/common/decorator/current-user.decorator';
import { Permissions } from 'src/common/decorator/permissions.decorator';
import { ACTION, RESSOURCE } from 'src/modules/identity/auth/types/auth.types';
import type { User } from 'src/modules/identity/users/entities/user.entity';
import { AcceptInvitationByTokenDto } from './dto/invitation.dto';
import { InvitationService } from './invitation.service';

/** The invitee's side. Sending and revoking live under /organizations/current. */
@Controller('invitations')
export class InvitationController {
  constructor(private readonly invitationService: InvitationService) {}

  @Permissions([{ resource: RESSOURCE.invitation, actions: [ACTION.read] }])
  @Get('me')
  getMyInvitations(@CurrentUser() user: User, @Paginate() query: PaginateQuery) {
    return this.invitationService.getMyInvitations(user, query);
  }

  /** From the emailed link: /invitations/accept?token=… on the frontend. */
  @Permissions([{ resource: RESSOURCE.invitation, actions: [ACTION.update] }])
  @Post('accept')
  acceptByToken(@CurrentUser() user: User, @Body() dto: AcceptInvitationByTokenDto) {
    return this.invitationService.acceptInvitationByToken(user, dto.token);
  }

  @Permissions([{ resource: RESSOURCE.invitation, actions: [ACTION.update] }])
  @Post(':id/accept')
  accept(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    return this.invitationService.acceptInvitation(user, id);
  }

  @Permissions([{ resource: RESSOURCE.invitation, actions: [ACTION.update] }])
  @Post(':id/decline')
  decline(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    return this.invitationService.declineInvitation(user, id);
  }
}

@Controller('admin/invitations')
export class AdminInvitationController {
  constructor(private readonly invitationService: InvitationService) {}

  @Permissions([
    { resource: RESSOURCE.invitation, actions: [ACTION.read] },
    { resource: RESSOURCE.admin, actions: [ACTION.read] },
  ])
  @Get()
  getInvitations(@Paginate() query: PaginateQuery) {
    return this.invitationService.getInvitations(query);
  }

  @Permissions([
    { resource: RESSOURCE.invitation, actions: [ACTION.read] },
    { resource: RESSOURCE.admin, actions: [ACTION.read] },
  ])
  @Get(':id')
  getInvitation(@Param('id', ParseIntPipe) id: number) {
    return this.invitationService.getInvitationById(id);
  }
}
