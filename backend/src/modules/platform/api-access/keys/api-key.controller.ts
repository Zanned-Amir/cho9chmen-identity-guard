import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Paginate, type PaginateQuery } from 'nestjs-paginate';
import { Permissions } from 'src/common/decorator/permissions.decorator';
import { CurrentUser } from 'src/common/decorator/current-user.decorator';
import {
  ACTION,
  ACTIVITY_LOG_ACTION,
  RESSOURCE,
} from 'src/modules/identity/auth/types/auth.types';
import type { User } from 'src/modules/identity/users/entities/user.entity';
import { AdminActivityLogService } from 'src/modules/identity/admin-activity-log/admin-activity-log.service';
import type { ActivityLogMessage } from 'src/modules/identity/admin-activity-log/types/activity-log-message';
import { ApiKeyService } from './api-key.service';
import { ApiKeyUsageService } from './api-key-usage.service';
import { ApiKeyCapabilityRegistry } from './api-key-capability.registry';
import {
  CreateApiKeyDto,
  RevokeApiKeyDto,
  SetApiKeyStatusDto,
  UpdateApiKeyDto,
} from './dto/api-key.dto';
import { API_KEY_STATUS } from '../types/api-key.types';
import type { ApiKey } from '../entities/api-key.entity';

/**
 * Administration of API keys — the internal side, behind a staff session
 * and the usual permission check. Nothing here is reachable with an API
 * key: a key can never mint, widen or inspect another key.
 *
 * Gated on its own api_key resource: whoever may flip maintenance mode
 * is not automatically someone who may mint credentials for third
 * parties, and separating them keeps that a deliberate grant.
 */
@Controller('api-keys')
export class ApiKeyController {
  constructor(
    private readonly keys: ApiKeyService,
    private readonly usage: ApiKeyUsageService,
    private readonly registry: ApiKeyCapabilityRegistry,
    private readonly activityLog: AdminActivityLogService,
  ) {}

  /**
   * What may be granted, derived from the decorators on the real
   * controllers at boot. The admin UI renders its matrix from this, so a
   * new external endpoint appears as a grantable capability without a
   * second list to update.
   */
  @Permissions([
    { resource: RESSOURCE.api_key, actions: [ACTION.read] },
  ])
  @Get('capabilities')
  listApiKeyCapabilities() {
    return {
      capabilities: this.registry.listApiKeyCapabilities(),
      endpoints: this.registry.listApiKeyEndpoints(),
    };
  }

  @Permissions([
    { resource: RESSOURCE.api_key, actions: [ACTION.read] },
  ])
  @Get()
  async listApiKeys(@Paginate() query: PaginateQuery) {
    const page = await this.keys.listApiKeys(query);
    // Mapped after paginate() so the page arithmetic stays in one
    // well-tested place while the response still carries only the fields
    // toApiKeyResponse names.
    return { ...page, data: page.data.map((key) => this.toApiKeyResponse(key)) };
  }

  // Declared after 'capabilities' so that literal route is matched
  // before this parameterised one.
  @Permissions([
    { resource: RESSOURCE.api_key, actions: [ACTION.read] },
  ])
  @Get(':id')
  async getApiKey(@Param('id', ParseIntPipe) id: number) {
    return this.toApiKeyResponse(await this.keys.findApiKeyOrFail(id));
  }

  @Permissions([
    { resource: RESSOURCE.api_key, actions: [ACTION.read] },
  ])
  @Get(':id/usage')
  async getApiKeyUsage(@Param('id', ParseIntPipe) id: number) {
    const key = await this.keys.findApiKeyOrFail(id);
    return await this.usage.summariseApiKeyUsage(key.key_id);
  }

  /**
   * The only response that ever contains the secret. It is not stored in
   * recoverable form, so an admin who loses it rotates rather than looks
   * it up — which is the property that makes a leaked key a bounded
   * problem.
   */
  @Permissions([
    { resource: RESSOURCE.api_key, actions: [ACTION.manage] },
  ])
  @Post()
  async createApiKey(@Body() dto: CreateApiKeyDto, @CurrentUser() user: User) {
    const issued = await this.keys.issueApiKey({
      label: dto.label,
      permissions: dto.permissions,
      environment: dto.environment,
      expiresInDays: dto.expires_in_days,
      allowedIps: dto.allowed_ips,
      createdBy: user?.id ?? null,
    });

    await this.auditApiKeyChange(user, 'api_key_created', issued.record);

    return {
      ...this.toApiKeyResponse(issued.record),
      // Shown once, never again.
      key: issued.plaintext,
    };
  }

  @Permissions([
    { resource: RESSOURCE.api_key, actions: [ACTION.manage] },
  ])
  @Patch(':id')
  async updateApiKey(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateApiKeyDto,
    @CurrentUser() user: User,
  ) {
    const key = await this.keys.updateApiKey(id, {
      label: dto.label,
      permissions: dto.permissions,
      expiresInDays: dto.expires_in_days,
      allowedIps: dto.allowed_ips,
    });

    await this.auditApiKeyChange(user, 'api_key_updated', key);
    return this.toApiKeyResponse(key);
  }

  @Permissions([
    { resource: RESSOURCE.api_key, actions: [ACTION.manage] },
  ])
  @Patch(':id/status')
  async setApiKeyStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SetApiKeyStatusDto,
    @CurrentUser() user: User,
  ) {
    const key = await this.keys.setApiKeyStatus(
      id,
      dto.enabled ? API_KEY_STATUS.active : API_KEY_STATUS.disabled,
    );
    await this.auditApiKeyChange(
      user,
      dto.enabled ? 'api_key_enabled' : 'api_key_disabled',
      key,
    );
    return this.toApiKeyResponse(key);
  }

  /** Issues a new secret, honouring the old one for a short grace window
   * so the consumer can deploy without an outage. */
  @Permissions([
    { resource: RESSOURCE.api_key, actions: [ACTION.manage] },
  ])
  @Post(':id/rotate')
  async rotateApiKey(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: User,
  ) {
    const issued = await this.keys.rotateApiKey(id);
    await this.auditApiKeyChange(user, 'api_key_rotated', issued.record);
    return { ...this.toApiKeyResponse(issued.record), key: issued.plaintext };
  }

  @Permissions([
    { resource: RESSOURCE.api_key, actions: [ACTION.manage] },
  ])
  /** Kills the credential but keeps the key listed, so the team can see
   * it was revoked and why. */
  @Post(':id/revoke')
  async revokeApiKey(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RevokeApiKeyDto,
    @CurrentUser() user: User,
  ) {
    const key = await this.keys.setApiKeyStatus(
      id,
      API_KEY_STATUS.revoked,
      dto?.reason,
    );
    await this.auditApiKeyChange(user, 'api_key_revoked', key);
    return this.toApiKeyResponse(key);
  }

  /** Deletes the key for good. The audit log keeps the record of it
   * having existed; the row does not survive. */
  @Delete(':id')
  async deleteApiKey(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RevokeApiKeyDto,
    @CurrentUser() user: User,
  ) {
    const key = await this.keys.deleteApiKey(id);
    await this.auditApiKeyChange(user, 'api_key_deleted', key);
    return this.toApiKeyResponse(key);
  }

  /**
   * Never includes secret_hash or previous_secret_hash. They are not
   * secrets a client could use, but publishing them would hand an
   * attacker an offline target for no reason at all.
   */
  private toApiKeyResponse(key: ApiKey) {
    return {
      id: key.id,
      key_id: key.key_id,
      label: key.label,
      display_prefix: key.display_prefix,
      environment: key.environment,
      permissions: key.permissions,
      status: key.status,
      expires_at: key.expires_at,
      allowed_ips: key.allowed_ips,
      last_used_at: key.last_used_at,
      last_used_ip: key.last_used_ip,
      revoked_at: key.revoked_at,
      revoked_reason: key.revoked_reason,
      created_at: key.created_at,
    };
  }

  private async auditApiKeyChange(user: User, message: ActivityLogMessage, key: ApiKey) {
    await this.activityLog.log({
      actor_id: user?.id ?? null,
      actor_name: user?.full_name ?? null,
      actor_email: user?.email ?? null,
      action: ACTIVITY_LOG_ACTION.settings_update,
      target_type: 'api_key',
      target_id: key.id,
      target_label: key.label,
      message,
    });
  }
}
