import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
  Logger,
} from '@nestjs/common';
import { map, type Observable } from 'rxjs';

import { ConfigService } from '@nestjs/config';

import { PENDING_OAUTH_REDIRECT } from '../constants/oauth-redirect.constant';

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  private readonly logger = new Logger(ResponseInterceptor.name);
  private readonly isProd: boolean;
  constructor(private readonly configService: ConfigService) {
    const nodeEnv = this.configService.getOrThrow<string>('NODE_ENV');
    this.isProd = nodeEnv === 'production';
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const response = context.switchToHttp().getResponse();
    const startTime = Date.now();

    return next.handle().pipe(
      map((data) => {
        const responseTime = Date.now() - startTime;

        // A guard that needs to redirect parks its target here, because a
        // status set inside a guard is wiped by Nest's own status
        // handling before the response is sent. Applied now — after the
        // handler, before the send — which is exactly where the OAuth
        // success path sets its 302 and why that one works.
        //
        // Status + Location only, never res.redirect(): that ends the
        // response itself, and Nest would then throw
        // ERR_HTTP_HEADERS_SENT sending this envelope. A 302 may carry a
        // body; the browser follows Location and discards it.
        const pendingRedirect = request[PENDING_OAUTH_REDIRECT];
        if (pendingRedirect) {
          response.status(302).location(pendingRedirect);
        }

        const statusCode = response.statusCode;

        if (this.isProd) {
          this.logger.log(
            `${request.method} ${request.url} - Status: ${statusCode} - ${responseTime}ms`,
          );
        } else {
          console.log({
            method: request.method,
            url: request.url,
            statusCode: statusCode,
            responseTime: `${responseTime}ms`,
          });
        }

        return {
          data,
          server_meta: {
            success: true,
            statusCode: statusCode,
            timestamp: new Date().toISOString(),
          },
        };
      }),
    );
  }
}
