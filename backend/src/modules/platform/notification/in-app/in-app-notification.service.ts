import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { NotificationRecipient } from './entities/notification-recipient.entity';
import { Notification } from './entities/notification.entity';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import {
  NOTIFICATION_TARGET_TYPES,
  NotifyInAppInput,
} from './types/in-app.types';
import {
  type NotificationEventPayload,
  NOTIFICATION_SCOPES,
} from '../types/notification.types';
import { NOTIFICATION_QUEUE } from '../types/notification.types';
@Injectable()
export class InAppNotificationService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,

    private readonly dataSource: DataSource,
    @InjectQueue(NOTIFICATION_QUEUE)
    private readonly notificationQueue: Queue<
      NotificationEventPayload,
      any,
      string
    >,
  ) {}

  async notify(input: NotifyInAppInput): Promise<void> {
    const recipientIds = await this.resolveRecipientIds(input);
    if (recipientIds.length === 0) return;

    const target_type =
      input.target_type ??
      (input.roles?.length || input.scopes?.length
        ? NOTIFICATION_TARGET_TYPES.ROLE
        : recipientIds.length > 1
          ? NOTIFICATION_TARGET_TYPES.GROUP
          : NOTIFICATION_TARGET_TYPES.USER);

    const targeting: Record<string, unknown> = {};
    if (input.roles?.length) targeting['roles'] = input.roles;
    if (input.scopes?.length) targeting['scopes'] = input.scopes;
    if (input.recipient_user_ids?.length) {
      targeting['user_ids'] = input.recipient_user_ids;
    }

    const savedNotifications = await this.dataSource.transaction(
      async (manager) => {
        const notificationRepository = manager.getRepository(Notification);
        const recipientRepository = manager.getRepository(
          NotificationRecipient,
        );

        const notification = notificationRepository.create({
          type: input.type,
          data: input.data ?? {},
          target_type,
          targeting,
          scopes: input.scopes ?? [NOTIFICATION_SCOPES.USER],
        });

        const savedNotification =
          await notificationRepository.save(notification);

        const recipients = recipientIds.map((userId) =>
          recipientRepository.create({
            notification_id: savedNotification.id,
            user_id: userId,
            read_at: null,
          }),
        );

        await recipientRepository.save(recipients);

        return [savedNotification];
      },
    );

    // enqueue only after commit succeeded
    for (const saved of savedNotifications) {
      for (const userId of recipientIds) {
        await this.notificationQueue.add('notification.created', {
          user_id: userId,
          notification_id: saved.id,
          type: saved.type,
          data: saved.data,
          created_at: saved.created_at.toISOString(),
        });
      }
    }
  }

  // Public (not just used internally) — NotificationService's SMS branch
  // reuses this exact same resolution so "notify these roles/scopes" means
  // the same set of people regardless of channel, instead of duplicating
  // this roles/scopes SQL a second time for SMS.
  async resolveRecipientIds(input: NotifyInAppInput): Promise<number[]> {
    const recipientSet = new Set<number>();

    for (const id of input.recipient_user_ids ?? []) {
      recipientSet.add(id);
    }

    if (input.roles?.length) {
      const usersWithRoles = await this.userRepository
        .createQueryBuilder('user')
        .innerJoin('user.roles', 'role')
        .where('role.name IN (:...roles)', { roles: input.roles })
        .select(['user.id'])
        .getMany();

      for (const user of usersWithRoles) {
        recipientSet.add(user.id);
      }
    }

    if (input.scopes?.length) {
      const usersWithScopes = await this.userRepository
        .createQueryBuilder('user')
        .innerJoin('user.roles', 'role')
        .where('role.scopes && :scopes::text[]', { scopes: input.scopes })
        .select(['user.id'])
        .distinct(true)
        .getMany();

      for (const user of usersWithScopes) {
        recipientSet.add(user.id);
      }
    }

    return [...recipientSet];
  }
}
