import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { WsException } from '@nestjs/websockets';
import { IS_PUBLIC_KEY } from 'src/common/decorator/public.decorator';
import { AuthorizationService } from '../services/authorization.service';
import type { AuthenticatedSocket } from '../ws/ws-auth.middleware';

/**
 * WebSocket counterpart of AuthorizationGuard: runs the same account,
 * email-verification, M2FA and @Permissions checks on each message handler.
 * Expects WsAuthMiddleware to have put the user on socket.data.
 */
@Injectable()
export class WsAuthorizationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authorizationService: AuthorizationService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const socket = context.switchToWs().getClient<AuthenticatedSocket>();
    const user = socket.data.user;

    if (!user) {
      throw new WsException('User not authenticated');
    }

    const result = await this.authorizationService.authorize(user, context);

    if (!result.allowed) {
      throw new WsException({
        message: result.reason || 'Access denied',
        requiresAction: result.requiresAction,
        metadata: result.metadata,
      });
    }

    socket.data.userPermissions =
      (result.metadata?.user_permissions as Set<string>) || new Set<string>();

    return true;
  }
}
