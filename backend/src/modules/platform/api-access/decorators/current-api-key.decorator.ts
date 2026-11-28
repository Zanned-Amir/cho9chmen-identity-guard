import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { ApiKeyRequest } from '../guards/api-key.guard';
import type { ApiKey } from '../entities/api-key.entity';

/**
 * The key that authenticated this request, as ApiKeyGuard resolved it.
 *
 * The counterpart to @CurrentUser for the API-key chain. A controller
 * needs it when a grant *enriches* a response rather than gating the
 * route — image URLs being the case that prompted this: the endpoint
 * answers either way, but what it includes depends on what the key holds.
 *
 * Undefined can only mean the route is not on the API-key chain, since
 * the guard refuses before a handler runs otherwise.
 */
export const CurrentApiKey = createParamDecorator(
  (_data: unknown, context: ExecutionContext): ApiKey | undefined =>
    context.switchToHttp().getRequest<ApiKeyRequest>().apiKey,
);
