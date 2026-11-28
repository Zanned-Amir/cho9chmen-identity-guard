import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import type { Response } from 'express';
import { Observable, tap } from 'rxjs';
import { Reflector } from '@nestjs/core';
import { API_KEY_AUTH_METADATA } from '../decorators/api-key-permissions.decorator';
import { ApiKeyUsageService } from '../keys/api-key-usage.service';
import type { ApiKeyRequest } from '../guards/api-key.guard';

/**
 * Counts every partner request, successes and failures alike.
 *
 * One interceptor rather than bookkeeping in each controller — the same
 * reasoning that put the maintenance refusal in a single axios
 * interceptor on the frontend: monitoring that has to be remembered at
 * each call site is monitoring that will be missing from the endpoint you
 * most wanted it on.
 *
 * Failures are recorded through the error path too. A key being refused
 * repeatedly is exactly what you want to see on the dashboard — a partner
 * calling with a revoked credential shows up as errors here rather than
 * as silence.
 */
@Injectable()
export class ApiKeyUsageInterceptor implements NestInterceptor {
  constructor(
    private readonly usage: ApiKeyUsageService,
    private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const usesApiKey = this.reflector.getAllAndOverride<boolean>(
      API_KEY_AUTH_METADATA,
      [context.getHandler(), context.getClass()],
    );
    if (!usesApiKey) return next.handle();

    const request = context.switchToHttp().getRequest<ApiKeyRequest>();
    const response = context.switchToHttp().getResponse<Response>();

    // The route pattern, not the concrete URL: `/products/:id` keeps the
    // top-endpoints list meaningful instead of one entry per product.
    const endpoint = `${request.method} ${request.route?.path ?? request.path}`;

    const record = (status: number) => {
      const keyId = request.apiKey?.key_id;
      if (!keyId) return;
      void this.usage.recordApiKeyRequest({ keyId, endpoint, status });
    };

    return next.handle().pipe(
      tap({
        next: () => record(response.statusCode),
        error: (error: { status?: number }) => record(error?.status ?? 500),
      }),
    );
  }
}
