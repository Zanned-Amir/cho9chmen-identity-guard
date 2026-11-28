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
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Paginate, type PaginateQuery } from 'nestjs-paginate';
import { Permissions } from 'src/common/decorator/permissions.decorator';
import { filterImage } from 'src/common/utils/file.utils';
import { MAX_FILE_SIZE } from 'src/modules/platform/files/constant/files.constant';
import { GetUsersAvatarsDto } from './dto/avatar-user.dto';
import { BulkUserIdsDto } from './dto/bulk-user-action.dto';
import { CheckEmailAvailabilityDto } from './dto/check-email-availability.dto';
import {
  CreateUserAddressDto,
  UpdateUserAddressDto,
} from './dto/create-user-address.dto';
import { OnboardingAnswersDto } from './dto/onboarding-answers.dto';
import { ONBOARDING_STATUS } from './types/users.types';
import {
  CreateUserDto,
  InviteBackofficeMemberDto,
  InviteUserDto,
} from './dto/create-user.dto';
import { OptionUserAdminDto, OptionUserDto } from './dto/option-user.dto';
import { ResetUserPasswordDto } from './dto/reset-user-password.dto';
import { SuspendUserDto } from './dto/suspend.dto';
import { AssignUserRolesDto } from './dto/assign-user-roles.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

import { CurrentUser } from 'src/common/decorator/current-user.decorator';
import { ACTION, RESSOURCE } from '../auth/types/auth.types';
import { CreateRoleDto } from './dto/create-role.dto';
import { DeleteRoleDto } from './dto/delete-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import type { User } from './entities/user.entity';
import { UserLevelGuard } from './guard/user-level.guard';
import { User as UserEntity } from 'src/modules/identity/users/entities/user.entity';
import { AuditLog } from 'src/common/decorator/audit-log.decorator';
//TODO: gaurds and permissions implementation
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  // ───── User Avatars ─────────────────────────────────────────────
  // 'me/avatar/*' routes MUST come before the ':id/avatar/*' ones below —
  // otherwise NestJS matches 'me' as the ':id' route first (registration
  // order), and ParseIntPipe rejects it with "numeric string is expected".

  @UseInterceptors(
    FileInterceptor('file', {
      fileFilter: filterImage,
      limits: { fileSize: MAX_FILE_SIZE },
    }),
  )
  @Post('me/avatar/upload')
  async uploadMyAvatar(
    @CurrentUser() user: User,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return await this.usersService.uploadUserAvatar(user.id, file);
  }

  @Delete('me/avatar')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteMyAvatar(@CurrentUser() user: User) {
    return await this.usersService.deleteUserAvatar(user.id);
  }

  @Get('me/avatar')
  async getMyAvatar(@CurrentUser() user: User) {
    return await this.usersService.getUserAvatar(user.id);
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.update] }])
  @UseInterceptors(
    FileInterceptor('file', {
      fileFilter: filterImage,
      limits: { fileSize: MAX_FILE_SIZE },
    }),
  )
  @AuditLog({ action: 'resource_update', target: 'user', message: 'avatar_changed', entity: UserEntity })
  @Post(':id/avatar/upload')
  async uploadUserAvatar(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return await this.usersService.uploadUserAvatar(id, file);
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.update] }])
  @AuditLog({ action: 'resource_update', target: 'user', message: 'avatar_removed', entity: UserEntity })
  @Delete(':id/avatar')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteUserAvatar(@Param('id', ParseIntPipe) id: number) {
    return await this.usersService.deleteUserAvatar(id);
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.read] }])
  @Get(':id/avatar')
  async getUserAvatar(@Param('id', ParseIntPipe) id: number) {
    return await this.usersService.getUserAvatar(id);
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.read] }])
  @Post('avatars')
  async getUsersAvatars(@Body() dto: GetUsersAvatarsDto) {
    return await this.usersService.getUsersAvatars(dto.ids);
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.read] }])
  @Get()
  async findUsers(@Paginate() query, @Query() dto: OptionUserAdminDto) {
    return await this.usersService.findUsers(query, dto);
  }

  // Declared before ':id' routes — 'customers' would otherwise be parsed
  // as an :id (and rejected by ParseIntPipe) if this came after them.
  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.read] }])
  @Get('customers')
  async findCustomers(@Paginate() query, @Query() dto: OptionUserAdminDto) {
    return await this.usersService.findCustomers(query, dto);
  }

  // Declared before the ':id' routes for the same reason as 'customers'
  // above. Gated on users:read: it says whether an address is taken and
  // by whom, which is a fact about an account, and the forms that ask it
  // (client picker, Nouveau client, invitation) all sit behind that grant
  // already.
  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.read] }])
  @Get('email-availability')
  async checkUserEmailAvailability(@Query() dto: CheckEmailAvailabilityDto) {
    return await this.usersService.checkEmailAvailability(dto.email);
  }

  // Its own permission, not RESSOURCE.users — the summary is aggregate
  // counts, no individual customer record, so it doesn't need the same
  // access as browsing/opening customer profiles.
  @Permissions([{ resource: RESSOURCE.customer_segments, actions: [ACTION.read] }])
  @Get('customers/segments-summary')
  async getCustomerSegmentsSummary() {
    return await this.usersService.getCustomerSegmentsSummary();
  }

  // ───── Bulk actions (customers) ────────────────────────────────────────
  // Must come before the :id-based routes below — NestJS matches routes
  // in declaration order, and ':id' matches any single path segment
  // (including the literal "bulk"), so e.g. POST /users/bulk/restore
  // would otherwise be swallowed by restoreUser's ParseIntPipe (same
  // class of bug as CampaignController/ProductsController — see their
  // own :id ordering comments). UserLevelGuard isn't applied here — it
  // reads request.params.id, which doesn't exist for a body-array bulk
  // route. In its place, every one of these passes @CurrentUser() through
  // to UsersService so assertBulkTarget can reject the actor's own id and
  // enforce the 'customer'/'member' scope per-item (see that method's
  // comment).
  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.delete] }])
  @Post('bulk/soft-delete')
  async bulkSoftDeleteUsers(
    @Body() dto: BulkUserIdsDto,
    @CurrentUser() actor: User,
  ) {
    return await this.usersService.bulkSoftDelete(dto.ids, actor, 'customer');
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.delete] }])
  @Post('bulk/hard-delete')
  async bulkHardDeleteUsers(
    @Body() dto: BulkUserIdsDto,
    @CurrentUser() actor: User,
  ) {
    return await this.usersService.bulkHardDelete(dto.ids, actor, 'customer');
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.restore] }])
  @Post('bulk/restore')
  async bulkRestoreUsers(
    @Body() dto: BulkUserIdsDto,
    @CurrentUser() actor: User,
  ) {
    return await this.usersService.bulkRestore(dto.ids, actor, 'customer');
  }

  // ───── Bulk actions (Team & Roles members) ─────────────────────────────
  // Same routes/reasoning as the customers block above, scoped the other
  // way — assertBulkTarget's 'member' scope requires the target to
  // actually have an internal role and re-checks the privilege-level
  // comparison UserLevelGuard would otherwise do.
  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.delete] }])
  @Post('bulk/members/soft-delete')
  async bulkSoftDeleteMembers(
    @Body() dto: BulkUserIdsDto,
    @CurrentUser() actor: User,
  ) {
    return await this.usersService.bulkSoftDelete(dto.ids, actor, 'member');
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.delete] }])
  @Post('bulk/members/hard-delete')
  async bulkHardDeleteMembers(
    @Body() dto: BulkUserIdsDto,
    @CurrentUser() actor: User,
  ) {
    return await this.usersService.bulkHardDelete(dto.ids, actor, 'member');
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.restore] }])
  @Post('bulk/members/restore')
  async bulkRestoreMembers(
    @Body() dto: BulkUserIdsDto,
    @CurrentUser() actor: User,
  ) {
    return await this.usersService.bulkRestore(dto.ids, actor, 'member');
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.create] }])
  @AuditLog({ action: 'resource_create', target: 'user', idParam: false })
  @Post()
  async createUser(@Body() createUserDto: CreateUserDto) {
    return await this.usersService.createUser(createUserDto);
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.create] }])
  @Post('invite/backoffice-member')
  async inviteBackoffice(
    @Body() dto: InviteBackofficeMemberDto,
    @CurrentUser() actor: User,
  ) {
    return await this.usersService.inviteBackoffice(dto, actor);
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.create] }])
  @AuditLog({ action: 'resource_create', target: 'user', message: 'customer_invited', idParam: false })
  @Post('invite/user')
  async inviteUser(@Body() dto: InviteUserDto) {
    return await this.usersService.inviteUser(dto);
  }

  @Permissions([{ resource: RESSOURCE.roles, actions: [ACTION.read] }])
  @Get('roles')
  async findRoles(@Paginate() query: PaginateQuery) {
    return await this.usersService.findRoles(query);
  }

  @Permissions([{ resource: RESSOURCE.roles, actions: [ACTION.read] }])
  @Get('roles/:id')
  async getRoleById(@Param('id', ParseIntPipe) id: number) {
    return await this.usersService.getRoleById(id);
  }

  @Permissions([{ resource: RESSOURCE.roles, actions: [ACTION.create] }])
  @Post('roles')
  async createRole(@Body() dto: CreateRoleDto, @CurrentUser() actor: User) {
    return await this.usersService.createRole(dto, actor);
  }
  @Patch('roles/:id')
  @Permissions([{ resource: RESSOURCE.roles, actions: [ACTION.update] }])
  async updateRole(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateRoleDto,
    @CurrentUser() actor: User,
  ) {
    return await this.usersService.updateRole(id, dto, actor);
  }

  @Delete('roles/:id')
  @Permissions([{ resource: RESSOURCE.roles, actions: [ACTION.delete] }])
  async deleteRole(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DeleteRoleDto,
    @CurrentUser() actor: User,
  ) {
    return await this.usersService.deleteRole(id, dto, actor);
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.read] }])
  @Get(':id/addresses')
  async findUserAddressesByUserId(
    @Param('id', ParseIntPipe) id: number,
    @Paginate() query: PaginateQuery,
  ) {
    return await this.usersService.getUserAddress(id, query);
  }

  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.read] }])
  @Get(':id')
  async findUserById(
    @Param('id', ParseIntPipe) id: number,
    @Query() dto: OptionUserDto,
  ) {
    return await this.usersService.findUserById(id, dto);
  }

  @UseGuards(UserLevelGuard)
  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.update] }])
  @Patch(':id')
  async updateUser(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateUserDto: UpdateUserDto,
    @CurrentUser() actor: User,
  ) {
    return await this.usersService.updateUser(id, updateUserDto, actor);
  }

  @UseGuards(UserLevelGuard)
  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.delete] }])
  @Delete(':id/soft')
  async softDeleteUser(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() actor: User,
  ) {
    return await this.usersService.softDeleteUser(id, actor);
  }

  @UseGuards(UserLevelGuard)
  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.delete] }])
  @Delete(':id/hard')
  async hardDeleteUser(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() actor: User,
  ) {
    return await this.usersService.hardDeleteUser(id, actor);
  }

  @UseGuards(UserLevelGuard)
  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.restore] }])
  @Post(':id/restore')
  async restoreUser(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() actor: User,
  ) {
    return await this.usersService.restoreUser(id, actor);
  }

  @UseGuards(UserLevelGuard)
  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.suspend] }])
  @Post(':id/suspend')
  async suspendUser(
    @Param('id', ParseIntPipe) id: number,
    @Body() suspendUserDto: SuspendUserDto,
    @CurrentUser() actor: User,
  ) {
    return await this.usersService.suspendUser(id, suspendUserDto, actor);
  }

  @UseGuards(UserLevelGuard)
  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.unsuspend] }])
  @Post(':id/unsuspend')
  async unsuspendUser(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() actor: User,
  ) {
    return await this.usersService.unsuspendUser(id, actor);
  }

  // assign_role, not update — a team member's role is deliberately a
  // separate grant from users:update (editing name/phone/verification),
  // so a role that can edit member profiles doesn't automatically get to
  // hand out roles too. UserLevelGuard still applies: can't touch
  // yourself or a member at/above your own level; the escalation check
  // (can't hand out a role at/above your own) lives in the service.
  @UseGuards(UserLevelGuard)
  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.assign_role] }])
  @Patch(':id/roles')
  async assignUserRoles(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AssignUserRolesDto,
    @CurrentUser() actor: User,
  ) {
    return await this.usersService.assignUserRoles(id, dto.role_ids, actor);
  }

  @UseGuards(UserLevelGuard)
  @Permissions([{ resource: RESSOURCE.users, actions: [ACTION.update] }])
  @Post(':id/reset-password')
  async resetUserPassword(
    @Param('id', ParseIntPipe) id: number,
    @Body() resetUserPasswordDto: ResetUserPasswordDto,
    @CurrentUser() actor: User,
  ) {
    return await this.usersService.resetUserPassword(id, resetUserPasswordDto, actor);
  }

  // ───── Onboarding ─────────────────────────────────────────────────
  // Its own endpoints rather than a field on PATCH /auth/me/settings.
  // Status and timestamps are transitions the server owns: a client that
  // could write them directly could claim a completed flow it never ran,
  // back-date one, or reopen a resolved one. Here it can only send
  // answers and name the transition it wants.
  //
  // Same "my own data" shape as the address/me group above — the user id
  // always comes from the session, never from a param.

  @Get('onboarding/me')
  async getMyOnboarding(@CurrentUser() user: User) {
    return await this.usersService.getMyOnboarding(user.id);
  }

  // Idempotent — replaying it never overwrites the original triggered_at
  // and never resets a resolved flow.
  @Post('onboarding/me/trigger')
  async triggerMyOnboarding(@CurrentUser() user: User) {
    return await this.usersService.triggerMyOnboarding(user.id);
  }

  // One-way: once resolved, replaying either of these returns the existing
  // state untouched instead of re-stamping it.
  @Post('onboarding/me/complete')
  async completeMyOnboarding(
    @CurrentUser() user: User,
    @Body() dto: OnboardingAnswersDto,
  ) {
    return await this.usersService.resolveMyOnboarding(
      user.id,
      ONBOARDING_STATUS.completed,
      dto,
    );
  }

  @Post('onboarding/me/skip')
  async skipMyOnboarding(
    @CurrentUser() user: User,
    @Body() dto: OnboardingAnswersDto,
  ) {
    return await this.usersService.resolveMyOnboarding(
      user.id,
      ONBOARDING_STATUS.skipped,
      dto,
    );
  }

  // Changing the answers after the fact — keeps status/triggered_at/
  // resolved_at and stamps updated_at, so an edit stays distinguishable
  // from the original resolution.
  @Patch('onboarding/me')
  async updateMyOnboardingAnswers(
    @CurrentUser() user: User,
    @Body() dto: OnboardingAnswersDto,
  ) {
    return await this.usersService.updateMyOnboardingAnswers(user.id, dto);
  }

  // ───── User Addresses ─────────────────────────────────────────────

  @Post('address/me')
  async createUserAddress(
    @Body() dto: CreateUserAddressDto,
    @CurrentUser() user: User,
  ) {
    return await this.usersService.createUserAddress(user.id, dto);
  }

  @Get('address/me')
  async getUserAddresses(
    @CurrentUser() user: User,
    @Paginate() query: PaginateQuery,
  ) {
    return await this.usersService.getUserAddress(user.id, query);
  }

  @Get('address/:address_id/me')
  async getUserAddressById(
    @CurrentUser() user: User,
    @Param('address_id', ParseIntPipe) address_id: number,
  ) {
    return await this.usersService.getUserAddressById(user.id, address_id);
  }

  @Patch('address/:address_id/me')
  async updateUserAddress(
    @CurrentUser() user: User,
    @Param('address_id', ParseIntPipe) address_id: number,
    @Body() dto: UpdateUserAddressDto,
  ) {
    return await this.usersService.updateUserAddress(user.id, address_id, dto);
  }

  @Delete('address/:address_id/me')
  async deleteUserAddress(
    @CurrentUser() user: User,
    @Param('address_id', ParseIntPipe) address_id: number,
  ) {
    return await this.usersService.deleteUserAddress(user.id, address_id);
  }
}
