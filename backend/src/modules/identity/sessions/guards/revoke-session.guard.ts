import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

@Injectable()
export class RevokeSessionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest() as Request;
    const session_id_to_revoke = request.params['id'];
    const current_session_id = request.headers['x-session-id'];

    // Was inverted — it threw for every session EXCEPT the caller's own
    // current one, meaning every legitimate "revoke someone else's / one
    // of my other devices' session" call 403'd, and revoking your own
    // current session (the one thing that should actually be blocked)
    // was the only case that went through.
    if (current_session_id === session_id_to_revoke) {
      throw new ForbiddenException('You cannot revoke your current session');
    }

    return true;
  }
}
