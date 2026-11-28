import { Controller, Get } from '@nestjs/common';
import { ACTION } from 'src/modules/identity/auth/types/auth.types';
import {
  ApiKeyAuth,
  ApiKeyPermissions,
} from '../decorators/api-key-permissions.decorator';
import { CurrentApiKey } from '../decorators/current-api-key.decorator';
import type { ApiKey } from '../entities/api-key.entity';
import { API_KEY_RESOURCE } from '../types/api-key.types';

/**
 * Example partner endpoint — the smallest route on the API-key chain.
 *
 * Lets an integrator check their key works (authentication, grants, rate
 * limit, usage metering) before any real surface exists. Copy this shape
 * for your own `/external/v1/*` controllers: `@ApiKeyAuth()` on the class,
 * `@ApiKeyPermissions` on every handler (a route without one is refused),
 * and a new entry in API_KEY_RESOURCE / API_KEY_CAPABILITIES.
 */
@ApiKeyAuth()
@Controller('external/v1/status')
export class ExternalStatusController {
  @ApiKeyPermissions([
    { resource: API_KEY_RESOURCE.status, actions: [ACTION.read] },
  ])
  @Get()
  getExternalStatus(@CurrentApiKey() apiKey?: ApiKey) {
    return {
      ok: true,
      key: apiKey?.label ?? null,
      environment: apiKey?.environment ?? null,
      server_time: new Date().toISOString(),
    };
  }
}
