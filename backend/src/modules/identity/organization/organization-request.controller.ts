import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { Paginate, type PaginateQuery } from 'nestjs-paginate';
import { AuditLog } from 'src/common/decorator/audit-log.decorator';
import { CurrentUser } from 'src/common/decorator/current-user.decorator';
import { Permissions } from 'src/common/decorator/permissions.decorator';
import { ACTION, RESSOURCE } from 'src/modules/identity/auth/types/auth.types';
import type { User } from 'src/modules/identity/users/entities/user.entity';
import {
  ApproveOrganizationRequestDto,
  CreateOrganizationRequestDto,
  RejectOrganizationRequestDto,
} from './dto/organization.dto';
import { OrganizationRequest } from './entities/organization-request.entity';
import { OrganizationRequestService } from './organization-request.service';

/** Asking the backoffice for an organization, instead of creating one directly. */
@Controller('organization-requests')
export class OrganizationRequestController {
  constructor(private readonly requestService: OrganizationRequestService) {}

  @Permissions([{ resource: RESSOURCE.organization_request, actions: [ACTION.create] }])
  @Post()
  createRequest(@CurrentUser() user: User, @Body() dto: CreateOrganizationRequestDto) {
    return this.requestService.createRequest(user, dto);
  }

  @Permissions([{ resource: RESSOURCE.organization_request, actions: [ACTION.read] }])
  @Get('me')
  getMyRequests(@CurrentUser() user: User, @Paginate() query: PaginateQuery) {
    return this.requestService.getMyRequests(user.id, query);
  }

  /** Withdraw a request still waiting for review. */
  @Permissions([{ resource: RESSOURCE.organization_request, actions: [ACTION.delete] }])
  @Delete(':id')
  cancelRequest(@CurrentUser() user: User, @Param('id', ParseIntPipe) id: number) {
    return this.requestService.cancelRequest(user.id, id);
  }
}

@Controller('admin/organization-requests')
export class AdminOrganizationRequestController {
  constructor(private readonly requestService: OrganizationRequestService) {}

  @Permissions([
    { resource: RESSOURCE.organization_request, actions: [ACTION.read] },
    { resource: RESSOURCE.admin, actions: [ACTION.read] },
  ])
  @Get()
  getRequests(@Paginate() query: PaginateQuery) {
    return this.requestService.getRequests(query);
  }

  @Permissions([
    { resource: RESSOURCE.organization_request, actions: [ACTION.read] },
    { resource: RESSOURCE.admin, actions: [ACTION.read] },
  ])
  @Get(':id')
  getRequest(@Param('id', ParseIntPipe) id: number) {
    return this.requestService.getRequest(id);
  }

  @AuditLog({
    action: 'resource_update',
    target: 'organization_request',
    message: 'organization_request_approved',
    entity: OrganizationRequest,
    track: ['status', 'name', 'slug', 'organization_id', 'review_note'],
  })
  @Permissions([
    { resource: RESSOURCE.organization_request, actions: [ACTION.update] },
    { resource: RESSOURCE.admin, actions: [ACTION.update] },
  ])
  @Post(':id/approve')
  approve(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ApproveOrganizationRequestDto
  ) {
    return this.requestService.approveRequest(user, id, dto);
  }

  @AuditLog({
    action: 'resource_update',
    target: 'organization_request',
    message: 'organization_request_rejected',
    entity: OrganizationRequest,
    track: ['status', 'review_note'],
  })
  @Permissions([
    { resource: RESSOURCE.organization_request, actions: [ACTION.update] },
    { resource: RESSOURCE.admin, actions: [ACTION.update] },
  ])
  @Post(':id/reject')
  reject(
    @CurrentUser() user: User,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectOrganizationRequestDto
  ) {
    return this.requestService.rejectRequest(user, id, dto);
  }
}
