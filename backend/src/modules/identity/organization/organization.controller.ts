import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Paginate, type PaginateQuery } from 'nestjs-paginate';
import { CurrentUser } from 'src/common/decorator/current-user.decorator';
import { Permissions } from 'src/common/decorator/permissions.decorator';
import { ACTION, RESSOURCE } from 'src/modules/identity/auth/types/auth.types';
import {
  CreateOrganizationInvitationBulkDto,
  CreateOrganizationInvitationDto,
} from 'src/modules/identity/invitation/dto/invitation.dto';
import { InvitationService } from 'src/modules/identity/invitation/invitation.service';
import type { User } from 'src/modules/identity/users/entities/user.entity';
import { TimelineQueryDto } from './activity/dto/timeline-query.dto';
import { OrganizationActivityService } from './activity/organization-activity.service';
import {
  CurrentMembership,
  CurrentOrganization,
  CurrentOrganizationActor,
  type OrganizationActor,
  OrganizationPermissions,
} from './decorators/organization.decorators';
import {
  CreateOrganizationDto,
  CreateOrganizationRoleDto,
  DeleteOrganizationDto,
  RemoveOrganizationMembersDto,
  TransferOwnershipDto,
  UpdateOrganizationConfigDto,
  UpdateOrganizationDto,
  UpdateOrganizationMemberDto,
  UpdateOrganizationRoleDto,
} from './dto/organization.dto';
import type { OrganizationMember } from './entities/organization-member.entity';
import type { Organization } from './entities/organization.entity';
import { OrganizationRoleService } from './organization-role.service';
import { OrganizationService } from './organization.service';

/**
 * Everything a signed-in user does with organizations. Routes under
 * `current` act on the organization named by the x-organization-id
 * header, with permissions from the caller's role in it.
 */
@Controller('organizations')
export class OrganizationController {
  constructor(
    private readonly organizationService: OrganizationService,
    private readonly roleService: OrganizationRoleService,
    private readonly invitationService: InvitationService,
    private readonly activityService: OrganizationActivityService
  ) {}

  @Permissions([{ resource: RESSOURCE.organization, actions: [ACTION.create] }])
  @Post()
  createOrganization(@CurrentUser() user: User, @Body() dto: CreateOrganizationDto) {
    return this.organizationService.createOrganization(dto, user);
  }

  @Permissions([{ resource: RESSOURCE.organization, actions: [ACTION.read] }])
  @Get('me')
  getMyMemberships(@CurrentUser() user: User, @Paginate() query: PaginateQuery) {
    return this.organizationService.getMyMemberships(user.id, query);
  }

  // ─── Current organization ────────────────────────────────────────────

  @OrganizationPermissions('organization:read')
  @Get('current')
  getCurrent(@CurrentOrganization() organization: Organization) {
    return this.organizationService.getOrganizationWithConfig(organization.id);
  }

  @OrganizationPermissions('organization:update')
  @Patch('current')
  updateCurrent(
    @CurrentUser() user: User,
    @CurrentOrganization() organization: Organization,
    @Body() dto: UpdateOrganizationDto
  ) {
    return this.organizationService.updateOrganization(organization.id, dto, user.id);
  }

  @OrganizationPermissions('organization_config:read')
  @Get('current/config')
  getConfig(@CurrentOrganization() organization: Organization) {
    return this.organizationService.getConfig(organization.id);
  }

  @OrganizationPermissions('organization_config:update')
  @Patch('current/config')
  updateConfig(
    @CurrentUser() user: User,
    @CurrentOrganization() organization: Organization,
    @Body() dto: UpdateOrganizationConfigDto
  ) {
    return this.organizationService.updateConfig(organization.id, dto, user.id);
  }

  /** Owner only (checked in the service); requires their password. */
  @OrganizationPermissions()
  @Patch('current/ownership')
  transferOwnership(
    @CurrentUser() user: User,
    @CurrentOrganization() organization: Organization,
    @Body() dto: TransferOwnershipDto
  ) {
    return this.organizationService.transferOwnership(organization, user, dto);
  }

  /** Owner only (checked in the service); requires their password. Soft delete. */
  @OrganizationPermissions()
  @Delete('current')
  deleteCurrent(
    @CurrentUser() user: User,
    @CurrentOrganization() organization: Organization,
    @Body() dto: DeleteOrganizationDto
  ) {
    return this.organizationService.deleteOrganization(organization, user, dto.password);
  }

  /** Leave the organization. The owner has to transfer ownership first. */
  @OrganizationPermissions()
  @Delete('current/membership')
  quit(@CurrentMembership() member: OrganizationMember) {
    return this.organizationService.quit(member);
  }

  // ─── Members ─────────────────────────────────────────────────────────

  @OrganizationPermissions('organization_member:read')
  @Get('current/members')
  getMembers(@CurrentOrganization() organization: Organization, @Paginate() query: PaginateQuery) {
    return this.organizationService.getMembers(organization.id, query);
  }

  @OrganizationPermissions('organization_member:read')
  @Get('current/members/:user_id')
  getMember(
    @CurrentOrganization() organization: Organization,
    @Param('user_id', ParseIntPipe) user_id: number
  ) {
    return this.organizationService.getMember(organization.id, user_id);
  }

  @OrganizationPermissions('organization_member:update')
  @Patch('current/members/:user_id')
  updateMember(
    @CurrentOrganization() organization: Organization,
    @CurrentOrganizationActor() actor: OrganizationActor,
    @Param('user_id', ParseIntPipe) user_id: number,
    @Body() dto: UpdateOrganizationMemberDto
  ) {
    return this.organizationService.updateMember(organization.id, actor, user_id, dto);
  }

  @OrganizationPermissions('organization_member:delete')
  @Delete('current/members/:user_id')
  removeMember(
    @CurrentOrganization() organization: Organization,
    @CurrentOrganizationActor() actor: OrganizationActor,
    @Param('user_id', ParseIntPipe) user_id: number
  ) {
    return this.organizationService.removeMembers(organization.id, actor, [user_id]);
  }

  @OrganizationPermissions('organization_member:delete')
  @Delete('current/members')
  removeMembers(
    @CurrentOrganization() organization: Organization,
    @CurrentOrganizationActor() actor: OrganizationActor,
    @Body() dto: RemoveOrganizationMembersDto
  ) {
    return this.organizationService.removeMembers(organization.id, actor, dto.user_ids);
  }

  // ─── Invitations ─────────────────────────────────────────────────────

  @OrganizationPermissions('organization_invitation:read')
  @Get('current/invitations')
  getInvitations(
    @CurrentOrganization() organization: Organization,
    @Paginate() query: PaginateQuery
  ) {
    return this.invitationService.getOrganizationInvitations(organization.id, query);
  }

  @OrganizationPermissions('organization_invitation:create')
  @Post('current/invitations')
  async invite(
    @CurrentUser() user: User,
    @CurrentOrganization() organization: Organization,
    @CurrentOrganizationActor() actor: OrganizationActor,
    @Body() dto: CreateOrganizationInvitationDto
  ) {
    const [invitation] = await this.invitationService.createOrganizationInvitations(
      organization,
      { user, ...actor },
      [dto]
    );
    return invitation;
  }

  @OrganizationPermissions('organization_invitation:create')
  @Post('current/invitations/bulk')
  inviteBulk(
    @CurrentUser() user: User,
    @CurrentOrganization() organization: Organization,
    @CurrentOrganizationActor() actor: OrganizationActor,
    @Body() dto: CreateOrganizationInvitationBulkDto
  ) {
    return this.invitationService.createOrganizationInvitations(
      organization,
      { user, ...actor },
      dto.invitations
    );
  }

  @OrganizationPermissions('organization_invitation:delete')
  @Delete('current/invitations/:id')
  revokeInvitation(
    @CurrentUser() user: User,
    @CurrentOrganization() organization: Organization,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.invitationService.revokeOrganizationInvitation(organization.id, id, user.id);
  }

  /** New link and expiry, emailed again; at most once a minute per invitation. */
  @OrganizationPermissions('organization_invitation:create')
  @Post('current/invitations/:id/resend')
  resendInvitation(
    @CurrentUser() user: User,
    @CurrentOrganization() organization: Organization,
    @CurrentOrganizationActor() actor: OrganizationActor,
    @Param('id', ParseIntPipe) id: number
  ) {
    return this.invitationService.resendOrganizationInvitation(
      organization,
      { user, ...actor },
      id
    );
  }

  // ─── Activity ────────────────────────────────────────────────────────

  /** The organization's own history: members, invitations, roles, settings. */
  @OrganizationPermissions('organization_activity:read')
  @Get('current/activity')
  getActivity(@CurrentOrganization() organization: Organization, @Query() query: TimelineQueryDto) {
    return this.activityService.getTimeline(organization.id, query);
  }

  // ─── Roles ───────────────────────────────────────────────────────────

  /** Built-ins (owner/admin/member) plus this organization's own roles. */
  @OrganizationPermissions('organization_role:read')
  @Get('current/roles')
  getRoles(@CurrentOrganization() organization: Organization) {
    return this.roleService.getRoles(organization.id);
  }

  @OrganizationPermissions('organization_role:create')
  @Post('current/roles')
  createRole(
    @CurrentOrganization() organization: Organization,
    @CurrentOrganizationActor() actor: OrganizationActor,
    @Body() dto: CreateOrganizationRoleDto
  ) {
    return this.roleService.createRole(organization.id, actor, dto);
  }

  @OrganizationPermissions('organization_role:update')
  @Patch('current/roles/:role_id')
  updateRole(
    @CurrentOrganization() organization: Organization,
    @CurrentOrganizationActor() actor: OrganizationActor,
    @Param('role_id', ParseIntPipe) role_id: number,
    @Body() dto: UpdateOrganizationRoleDto
  ) {
    return this.roleService.updateRole(organization.id, actor, role_id, dto);
  }

  @OrganizationPermissions('organization_role:delete')
  @Delete('current/roles/:role_id')
  deleteRole(
    @CurrentOrganization() organization: Organization,
    @CurrentOrganizationActor() actor: OrganizationActor,
    @Param('role_id', ParseIntPipe) role_id: number
  ) {
    return this.roleService.deleteRole(organization.id, actor, role_id);
  }
}
