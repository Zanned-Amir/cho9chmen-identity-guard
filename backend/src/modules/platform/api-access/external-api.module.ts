import { Module } from '@nestjs/common';
import { ApiAccessModule } from './api-access.module';
import { ExternalStatusController } from './status/external-status.controller';

/**
 * What API keys can actually read: the versioned /api/external/v1
 * surface.
 *
 * Separate from ApiAccessModule so the credential layer stays free of
 * feature dependencies — see that module's comment for why. Adding a new
 * external surface means importing its feature module *here*, never there.
 */
@Module({
  imports: [ApiAccessModule],
  controllers: [ExternalStatusController],
})
export class ExternalApiModule {}
