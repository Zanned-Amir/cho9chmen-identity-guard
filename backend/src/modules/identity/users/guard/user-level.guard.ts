import {
  BadRequestException,
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { User } from '../entities/user.entity';
import { getMaxRoleLevel } from '../types/users.types';

@Injectable()
export class UserLevelGuard implements CanActivate {
  constructor(
    @InjectRepository(User) private readonly userRepository: Repository<User>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const currentUser: User = request.user;

    if (!currentUser) {
      throw new UnauthorizedException('User not authenticated');
    }

    // Get target user ID from route params
    const targetUserId = Number.parseInt(request.params.id);

    if (!targetUserId) {
      throw new BadRequestException('Invalid user ID');
    }

    // If user is trying to manipulate themselves, allow it
    if (currentUser.id === targetUserId) {
      throw new ForbiddenException('You cannot modify your own user account');
    }

    // Fetch target user with roles (include soft-deleted users so restore/suspend routes work)
    const targetUser = await this.userRepository.findOne({
      where: { id: targetUserId },
      relations: ['roles'],
      withDeleted: true,
    });

    if (!targetUser) {
      throw new BadRequestException('Target user not found');
    }

    if (!targetUser.roles || targetUser.roles.length === 0) {
      throw new ForbiddenException('Target user has no roles assigned');
    }

    // Get the highest level role for current user
    const currentUserMaxLevel = getMaxRoleLevel(currentUser.roles);

    // Get the highest level role for target user
    const targetUserMaxLevel = getMaxRoleLevel(targetUser.roles);

    // Current user must have a higher level (less privileged users have lower level numbers)
    // to be able to modify a target user
    if (currentUserMaxLevel <= targetUserMaxLevel) {
      throw new ForbiddenException(
        `You cannot modify users with level ${targetUserMaxLevel} or higher. Your level: ${currentUserMaxLevel}`,
      );
    }

    return true;
  }
}
