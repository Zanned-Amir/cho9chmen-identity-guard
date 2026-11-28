import {
  type ExecutionContext,
  HttpException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Request, Response } from 'express';
import type { Observable } from 'rxjs';
import { AuthService } from '../auth.service';
import { refreshCookieName } from '../auth-cookies';

@Injectable()
export class JwtRefreshAuthGuard extends AuthGuard('jwt-refresh') {
  constructor(private readonly authService: AuthService) {
    super();
  }

  canActivate(context: ExecutionContext): boolean | Promise<boolean> | Observable<boolean> {
    return super.canActivate(context);
  }

  handleRequest(err: any, user: any, info: any, context: ExecutionContext) {
    if (err || !user) {
      this.clearRefusedRefreshCookie(err, context);

      if (info?.name === 'TokenExpiredError') {
        throw new UnauthorizedException('Refresh token has expired. Please log in again');
      }

      if (info?.name === 'JsonWebTokenError') {
        throw new UnauthorizedException('Invalid refresh token format');
      }

      if (info?.name === 'NotBeforeError') {
        throw new UnauthorizedException('Refresh token is not active yet');
      }

      if (info?.message === 'No auth token') {
        throw new UnauthorizedException('Refresh token is required');
      }

      // If there's an original error, prioritize it
      if (err) {
        console.error('JWT Refresh Guard Error:', err);
        throw new UnauthorizedException(err.message || 'Refresh token validation failed');
      }

      throw new UnauthorizedException('Invalid or expired refresh token. Please log in again');
    }

    return user;
  }

  /**
   * A refused refresh cookie will be refused again, yet the browser keeps
   * sending it until it expires, so every page load of a signed out visitor
   * retried the refresh. Server errors keep the cookie: the token may still
   * be good once the backend recovers.
   */
  private clearRefusedRefreshCookie(err: unknown, context: ExecutionContext) {
    const isServerError =
      Boolean(err) && !(err instanceof HttpException && err.getStatus() < 500);
    if (isServerError) return;

    const http = context.switchToHttp();
    if (!http.getRequest<Request>().cookies?.[refreshCookieName()]) return;

    this.authService.clearAuthCookies(http.getResponse<Response>());
  }
}
