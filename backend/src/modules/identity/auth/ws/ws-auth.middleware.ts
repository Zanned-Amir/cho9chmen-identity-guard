import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { parse } from 'cookie';
import type { Socket } from 'socket.io';
import { AuthService } from '../auth.service';
import type { UserData } from '../services/authorization.service';
import type { AccessTokenPayload } from '../types/auth.interfaces';
import { authCookieName } from '../auth-cookies';

export interface WsSocketData {
  user?: UserData;
  session_id?: number;
  userPermissions?: Set<string>;
}

export type AuthenticatedSocket = Socket<any, any, any, WsSocketData>;

/**
 * Handshake authentication for Socket.IO gateways — the WebSocket
 * counterpart of JwtStrategy. Register it in the gateway's afterInit:
 *
 *   afterInit(server: Server) { server.use(this.wsAuth.use()); }
 */
@Injectable()
export class WsAuthMiddleware {
  private readonly logger = new Logger('WsAuth');

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly authService: AuthService
  ) {}

  use() {
    return async (socket: AuthenticatedSocket, next: (err?: Error) => void) => {
      const token = this.extractToken(socket);
      if (!token) {
        this.logger.warn(`Connection rejected: no token (${socket.id})`);
        return next(new Error('Authentication token is required'));
      }

      let payload: AccessTokenPayload;
      try {
        payload = await this.jwtService.verifyAsync<AccessTokenPayload>(token, {
          secret: this.configService.getOrThrow<string>('JWT_SECRET'),
        });
      } catch (err: any) {
        return next(new Error(this.jwtErrorMessage(err)));
      }

      try {
        const user: UserData = await this.authService.getUserJwt(payload.user_id);
        user.m2fa_authenticated = payload.m2fa_authenticated;
        user.m2fa_required = payload.m2fa_required;

        socket.data.user = user;
        socket.data.session_id = payload.session_id;
        next();
      } catch {
        this.logger.warn(`Connection rejected: user ${payload.user_id} not found`);
        next(new Error('Unauthorized: user not found'));
      }
    };
  }

  // Same sources as JwtStrategy: the `authentication` cookie, then a bearer
  // token — from the Socket.IO `auth` payload or the Authorization header.
  private extractToken(socket: Socket): string | undefined {
    const cookieHeader = socket.handshake.headers.cookie;
    const fromCookie = cookieHeader ? parse(cookieHeader)[authCookieName()] : undefined;
    if (fromCookie) return fromCookie;

    const fromAuth = socket.handshake.auth?.token;
    if (typeof fromAuth === 'string' && fromAuth) return fromAuth;

    const authHeader = socket.handshake.headers.authorization;
    return typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
      ? authHeader.replace('Bearer ', '')
      : undefined;
  }

  private jwtErrorMessage(err: any): string {
    switch (err?.name) {
      case 'TokenExpiredError':
        return 'Your session has expired. Please log in again';
      case 'JsonWebTokenError':
        return 'Invalid authentication token';
      case 'NotBeforeError':
        return 'Token is not active yet';
      default:
        return 'Authentication failed. Please provide a valid token';
    }
  }
}
