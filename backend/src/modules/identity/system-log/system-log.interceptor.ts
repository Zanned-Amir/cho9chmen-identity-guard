import * as crypto from 'crypto';
import {
  type CallHandler,
  type ExecutionContext,
  HttpException,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { Observable } from 'rxjs';
import { throwError } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import type { SystemLogService } from './system-log.service';
import type { SystemLogLevel } from './types/system-log.types';

/**
 * Persists one row per HTTP request to system_logs, powering the
 * "Logs système (développeur)" page. Registered manually in main.ts
 * (`app.get(SystemLogService)` after bootstrap) rather than via
 * @Injectable() + APP_INTERCEPTOR, matching the existing pattern for
 * ResponseInterceptor — kept out of the request/response body contract
 * entirely, so it can't affect what clients receive even if something
 * here misbehaves.
 *
 * Deliberately does not replace or duplicate AllExceptionsFilter: this
 * only observes the request/response stream to record a log row, it
 * never touches the error response actually sent to the client.
 */
export class SystemLogInterceptor implements NestInterceptor {
  constructor(private readonly systemLogService: SystemLogService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();

    const req_id = `req_${crypto.randomUUID().slice(0, 8)}`;
    const started_at = Date.now();
    const service = this.resolveService(request.path);
    const user_id = (request as any).user?.id ?? null;

    return next.handle().pipe(
      tap(() => {
        const duration_ms = Date.now() - started_at;
        const status_code = response.statusCode;
        void this.systemLogService.log({
          level: this.levelForStatus(status_code),
          service,
          message: `${request.method} ${request.path}`,
          req_id,
          method: request.method,
          path: request.path,
          status_code,
          duration_ms,
          user_id,
          ip_address: request.ip ?? null,
        });
      }),
      catchError((error) => {
        const duration_ms = Date.now() - started_at;
        const status_code = error instanceof HttpException ? error.getStatus() : 500;
        void this.systemLogService.log({
          level: this.levelForStatus(status_code),
          service,
          message: `${request.method} ${request.path}: ${error instanceof Error ? error.message : 'Unknown error'}`,
          req_id,
          method: request.method,
          path: request.path,
          status_code,
          duration_ms,
          user_id,
          ip_address: request.ip ?? null,
          stack: error instanceof Error ? (error.stack ?? null) : null,
        });
        return throwError(() => error);
      })
    );
  }

  private levelForStatus(status: number): SystemLogLevel {
    if (status >= 500) return 'error';
    if (status >= 400) return 'warn';
    return 'info';
  }

  /**
   * Service tag = the first real route segment after the global `/api`
   * prefix, e.g. /api/sessions/123 -> "sessions". Falls back to "app" for
   * the bare root.
   */
  private resolveService(path: string): string {
    const segments = path.split('/').filter(Boolean);
    const withoutApiPrefix = segments[0] === 'api' ? segments.slice(1) : segments;
    return withoutApiPrefix[0] ?? 'app';
  }
}
