import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Query } from '@nestjs/common';
import { Paginate, type PaginateQuery } from 'nestjs-paginate';
import { AuditLog } from 'src/common/decorator/audit-log.decorator';
import { CurrentUser } from 'src/common/decorator/current-user.decorator';
import { Permissions } from 'src/common/decorator/permissions.decorator';
import { ACTION, RESSOURCE } from 'src/modules/identity/auth/types/auth.types';
import type { User } from 'src/modules/identity/users/entities/user.entity';
import { TimelineQueryDto } from './activity/dto/timeline-query.dto';
import { OrganizationActivityService } from './activity/organization-activity.service';
import { AdminTransferOwnershipDto, AdminUpdateOrganizationDto } from './dto/organization.dto';
import { Organization } from './entities/organization.entity';
import { OrganizationService } from './organization.service';

/**
 * Backoffice moderation of every organization, by global role. Every
 * change is recorded in the Journal d'activité (@AuditLog).
 */
@Controller('admin/organizations')
export class AdminOrganizationController {
  constructor(
    private readonly organizationService: OrganizationService,
    private readonly activityService: OrganizationActivityService
  ) {}

  @Permissions([
    { resource: RESSOURCE.organization, actions: [ACTION.read] },
    { resource: RESSOURCE.admin, actions: [ACTION.read] },
  ])
  @Get()
  getOrganizations(@Paginate() query: PaginateQuery) {
    return this.organizationService.getOrganizations(query);
  }

  @Permissions([
    { resource: RESSOURCE.organization, actions: [ACTION.read] },
    { resource: RESSOURCE.admin, actions: [ACTION.read] },
  ])
  @Get(':organization_id')
  getOrganization(@Param('organization_id', ParseIntPipe) organization_id: number) {
    return this.organizationService.getOrganizationAdmin(organization_id);
  }

  /** Includes suspending, archiving, verifying and the entity link. */
  @AuditLog({
    action: 'resource_update',
    target: 'organization',
    idParam: 'organization_id',
    entity: Organization,
    track: ['name', 'slug', 'description', 'status', 'is_verified', 'type', 'type_id'],
  })
  @Permissions([
    { resource: RESSOURCE.organization, actions: [ACTION.update] },
    { resource: RESSOURCE.admin, actions: [ACTION.update] },
  ])
  @Patch(':organization_id')
  updateOrganization(
    @CurrentUser() user: User,
    @Param('organization_id', ParseIntPipe) organization_id: number,
    @Body() dto: AdminUpdateOrganizationDto
  ) {
    return this.organizationService.updateOrganization(organization_id, dto, user.id);
  }

  @AuditLog({
    action: 'resource_update',
    target: 'organization',
    message: 'organization_ownership_transferred',
    idParam: 'organization_id',
    entity: Organization,
    track: ['owner_id'],
  })
  @Permissions([
    { resource: RESSOURCE.organization, actions: [ACTION.update] },
    { resource: RESSOURCE.admin, actions: [ACTION.update] },
  ])
  @Patch(':organization_id/ownership')
  transferOwnership(
    @CurrentUser() user: User,
    @Param('organization_id', ParseIntPipe) organization_id: number,
    @Body() dto: AdminTransferOwnershipDto
  ) {
    return this.organizationService.transferOwnershipAdmin(organization_id, dto, user.id);
  }

  /** Soft delete; restorable below. */
  @AuditLog({
    action: 'resource_delete',
    target: 'organization',
    message: 'moved_to_trash',
    idParam: 'organization_id',
    entity: Organization,
  })
  @Permissions([
    { resource: RESSOURCE.organization, actions: [ACTION.delete] },
    { resource: RESSOURCE.admin, actions: [ACTION.delete] },
  ])
  @Delete(':organization_id')
  deleteOrganization(
    @CurrentUser() user: User,
    @Param('organization_id', ParseIntPipe) organization_id: number
  ) {
    return this.organizationService.softDeleteOrganization(organization_id, user.id);
  }

  @AuditLog({
    action: 'resource_update',
    target: 'organization',
    message: 'restored_from_trash',
    idParam: 'organization_id',
    entity: Organization,
  })
  @Permissions([
    { resource: RESSOURCE.organization, actions: [ACTION.restore] },
    { resource: RESSOURCE.admin, actions: [ACTION.update] },
  ])
  @Patch(':organization_id/restore')
  restoreOrganization(
    @CurrentUser() user: User,
    @Param('organization_id', ParseIntPipe) organization_id: number
  ) {
    return this.organizationService.restoreOrganization(organization_id, user.id);
  }

  /** The same timeline the organization's owners and admins see. */
  @Permissions([
    { resource: RESSOURCE.organization, actions: [ACTION.read] },
    { resource: RESSOURCE.admin, actions: [ACTION.read] },
  ])
  @Get(':organization_id/activity')
  getActivity(
    @Param('organization_id', ParseIntPipe) organization_id: number,
    @Query() query: TimelineQueryDto
  ) {
    return this.activityService.getTimeline(organization_id, query);
  }

  @Permissions([
    { resource: RESSOURCE.organization_member, actions: [ACTION.read] },
    { resource: RESSOURCE.admin, actions: [ACTION.read] },
  ])
  @Get(':organization_id/members')
  getMembers(
    @Param('organization_id', ParseIntPipe) organization_id: number,
    @Paginate() query: PaginateQuery
  ) {
    return this.organizationService.getMembers(organization_id, query);
  }
}
