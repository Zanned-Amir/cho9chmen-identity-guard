import { Module } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApiKey } from './entities/api-key.entity';
import { RedisModule } from 'src/modules/integrations/redis/redis.module';
import { AdminActivityLogModule } from 'src/modules/identity/admin-activity-log/admin-activity-log.module';
import { ApiKeyService } from './keys/api-key.service';
import { ApiKeyUsageService } from './keys/api-key-usage.service';
import { ApiKeyCapabilityRegistry } from './keys/api-key-capability.registry';
import { ApiKeyController } from './keys/api-key.controller';
import { ApiKeyGuard } from './guards/api-key.guard';
import { ApiKeyRateLimitService } from './keys/api-key-rate-limit.service';

/**
 * The credential layer: issuing, verifying, rate-limiting and metering
 * API keys, plus the admin screens that manage them.
 *
 * Deliberately knows nothing about what the keys are used to read. The
 * endpoints live in ExternalApiModule, and the split is not cosmetic:
 * GlobalGuard composes these guards, so CommonModule imports this module,
 * and anything imported here is therefore imported by every request path
 * in the application. Pulling a feature module in here produces a cycle
 * (CommonModule -> ApiAccess -> Feature -> CommonModule) that Nest refuses
 * to instantiate. Keeping this module's imports down to storage, Redis and
 * the audit log keeps that impossible.
 *
 * DiscoveryModule is for ApiKeyCapabilityRegistry, which reads the
 * decorators off the real controllers at boot so the admin grant matrix
 * is generated rather than maintained by hand.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([ApiKey]),
    DiscoveryModule,
    RedisModule,
    AdminActivityLogModule,
  ],
  controllers: [ApiKeyController],
  providers: [
    ApiKeyService,
    ApiKeyUsageService,
    ApiKeyCapabilityRegistry,
    ApiKeyRateLimitService,
    ApiKeyGuard,
  ],
  exports: [
    ApiKeyService,
    ApiKeyUsageService,
    ApiKeyCapabilityRegistry,
    ApiKeyRateLimitService,
    ApiKeyGuard,
  ],
})
export class ApiAccessModule {}
