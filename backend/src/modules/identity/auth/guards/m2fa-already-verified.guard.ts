import {
  BadRequestException,
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import type { UserData } from '../services/authorization.service';

@Injectable()
export class M2FAAlreadyVerifiedGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user: UserData = request.user;

    if (user && user.m2fa_required === false) {
      throw new BadRequestException('Two-factor authentication is not required for this user');
    }

    // Check if user has already completed M2FA for this session
    if (user && user.m2fa_authenticated === true) {
      throw new BadRequestException('Two-factor authentication already verified for this session');
    }

    return true;
  }
}
