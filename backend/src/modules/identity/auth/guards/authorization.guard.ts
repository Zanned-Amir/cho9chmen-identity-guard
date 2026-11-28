import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from 'src/common/decorator/public.decorator';
import type { User } from '../../users/entities/user.entity';
import { AuthorizationService } from '../services/authorization.service';

@Injectable()
export class AuthorizationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authorizationService: AuthorizationService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Check if route is marked as public
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user: User = request.user;

    if (!user) {
      throw new UnauthorizedException('User not authenticated');
    }

    const result = await this.authorizationService.authorize(user, context);

    if (!result.allowed) {
      throw new UnauthorizedException({
        message: result.reason || 'Access denied',
        requiresAction: result.requiresAction,
        metadata: result.metadata,
      });
    }

    // Attach user permissions to the request for downstream use
    request.userPermissions =
      (result.metadata?.user_permissions as Set<string>) || new Set<string>();

    return true;
  }
}
