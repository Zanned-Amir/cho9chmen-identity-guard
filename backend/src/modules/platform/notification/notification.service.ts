import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_TYPE_SCOPES,
  NOTIFICATION_SCOPES,
  NotifyInput,
} from './types/notification.types';
import { InAppNotificationService } from './in-app/in-app-notification.service';
import { paginate, PaginateQuery } from 'nestjs-paginate';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { notificationPaginationConfig } from './in-app/pagination/in-app-notification.pagination';
import { NotificationRecipient } from './in-app/entities/notification-recipient.entity';
import { Notification } from './in-app/entities/notification.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import {
  SMS_QUEUE,
  type SmsMetadata,
} from 'src/modules/integrations/sms/types/sms.types';
import { resolveSmsBody } from './utils/sms-body-resolver.utils';
import { resolvePushBody } from './utils/push-body-resolver.utils';
import {
  PUSH_QUEUE,
  type PushMetadata,
} from 'src/modules/integrations/push/types/push.types';
import { PushDeviceService } from 'src/modules/integrations/push/push-device.service';

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);
  constructor(
    private readonly inAppNotificationService: InAppNotificationService,
    @InjectRepository(Notification)
    private readonly notificationRepository: Repository<Notification>,

    @InjectRepository(NotificationRecipient)
    private readonly notificationRecipientRepository: Repository<NotificationRecipient>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectQueue(SMS_QUEUE)
    private readonly smsQueue: Queue<SmsMetadata, any, string>,
    @InjectQueue(PUSH_QUEUE)
    private readonly pushQueue: Queue<PushMetadata, any, string>,
    private readonly pushDeviceService: PushDeviceService,
    private readonly configService: ConfigService,
  ) {}
  /**
   * Swaps the broad `backoffice` scope for the slice this notification is
   * actually for (NOTIFICATION_TYPE_SCOPES) — see that map for why.
   *
   * Only the broad scope is replaced: a caller that already named its
   * audience, or targeted specific users/roles, is left exactly as it
   * asked. A type with no mapping is left broad too, which is what keeps
   * system alerts and maintenance notices going to everyone.
   */
  private narrowScopes(input: NotifyInput): NotifyInput {
    const targeted = NOTIFICATION_TYPE_SCOPES[input.type];
    if (!targeted?.length) return input;

    const scopes = input.scopes ?? [];
    if (!scopes.includes(NOTIFICATION_SCOPES.BACKOFFICE)) return input;

    return {
      ...input,
      scopes: [
        ...scopes.filter((scope) => scope !== NOTIFICATION_SCOPES.BACKOFFICE),
        ...targeted,
      ],
    };
  }

  async notify(rawInput: NotifyInput): Promise<void> {
    const input = this.narrowScopes(rawInput);
    const notificationsEnabled = this.configService.getOrThrow<boolean>(
      'NOTIFICATIONS_ENABLED',
      true,
    );
    if (!notificationsEnabled) {
      this.logger.warn(
        `Notification skipped because notifications are disabled in config. Channel: ${input.channel}, Type: ${input.type}`,
      );
      return;
    }
    switch (input.channel) {
      case NOTIFICATION_CHANNELS.IN_APP:
        await this.inAppNotificationService.notify({
          type: input.type,
          data: input.data,
          recipient_user_ids: input.recipient_user_ids,
          roles: input.roles,
          scopes: input.scopes,
        });

        this.logger.debug(
          `Notification sent via channel: ${input.channel} for type: ${input.type} to users: ${input.recipient_user_ids} with roles: ${input.roles}`,
        );

        // A staff-scoped in-app notification is also pushed to the staff
        // app (mobile/staff), because they are the same message on two
        // transports to the same people — the phone is a second window
        // onto this feed, not a separate audience.
        //
        // Mirrored here rather than by adding a second notify() call at
        // each site: every domain service that raises one of these
        // already builds a full payload for the in-app channel, and
        // duplicating all eight of them is how the two copies drift.
        // Anything genuinely push-only can still ask for
        // NOTIFICATION_CHANNELS.PUSH directly.
        //
        // Customer-scoped notifications are deliberately excluded — the
        // only app that registers device tokens is the staff one, so a
        // customer's order confirmation has nowhere to go here anyway.
        if (this.isStaffAudience(input)) {
          await this.dispatchPush(input);
        }
        break;

      // Reuses the exact same recipient_user_ids/roles/scopes resolution
      // the in-app channel uses (InAppNotificationService.resolveRecipientIds)
      // so "notify these roles" means the same set of people regardless of
      // channel. SMS_QUEUE/SmsWorker (integrations/sms) do the actual
      // sending — this only resolves *who* and builds the body text, same
      // division of responsibility OrdersService.sendOrderEmail has with
      // EMAIL_QUEUE/EmailWorker, just centralized here instead of
      // duplicated per domain service.
      //
      // EMAIL is deliberately still unhandled here (falls to `default`,
      // same as before) — its templates carry far richer, template-specific
      // context (order items, thumbnails, links...) than
      // NotificationPayloadMap[T] provides, so domain services keep
      // building/enqueuing branded emails directly via EMAIL_QUEUE for now.
      // SMS's plain-text body doesn't have that mismatch, which is why it
      // could be centralized without a bigger, unrequested refactor.
      case NOTIFICATION_CHANNELS.SMS: {
        const recipientIds =
          await this.inAppNotificationService.resolveRecipientIds({
            type: input.type,
            recipient_user_ids: input.recipient_user_ids,
            roles: input.roles,
            scopes: input.scopes,
          });
        if (recipientIds.length === 0) break;

        const recipients = await this.userRepository.find({
          where: { id: In(recipientIds) },
          select: { id: true, phone_number: true },
        });

        const body = resolveSmsBody(input.type, input.data ?? {});

        for (const recipient of recipients) {
          if (!recipient.phone_number) continue;

          await this.smsQueue.add('sms.notify', {
            to: recipient.phone_number,
            body,
            reference: `${input.type}:${recipient.id}`,
          });
        }

        this.logger.debug(
          `Notification queued via channel: ${input.channel} for type: ${input.type} to users: ${input.recipient_user_ids} with roles: ${input.roles}`,
        );
        break;
      }

      // Push-only: for a caller that wants the phones to buzz without an
      // in-app row. Everything staff-scoped already gets here via the
      // IN_APP mirror above. See dispatchPush for how recipients resolve.
      case NOTIFICATION_CHANNELS.PUSH:
        await this.dispatchPush(input);
        break;

      default:
        this.logger.warn(
          `Unsupported notification channel: ${input.channel} for notification type: ${input.type}`,
        );
    }
  }

  /**
   * True when this notification is aimed at staff rather than customers.
   *
   * Scope-based, not type-based: `narrowScopes` above has already swapped
   * the broad `backoffice` scope for the specific slice a type belongs to
   * (all of which are themselves `backoffice:*`), so a prefix test keeps
   * working as new slices are added. A notification that named its
   * recipients or roles explicitly, with no scope at all, is left alone —
   * the caller was specific about the audience and pushing to their
   * phones as well is not something to assume.
   */
  private isStaffAudience(input: NotifyInput): boolean {
    return (
      input.scopes?.some((scope) =>
        scope.startsWith(NOTIFICATION_SCOPES.BACKOFFICE),
      ) ?? false
    );
  }

  /**
   * Resolves recipients into device tokens and queues one push job.
   *
   * Uses the same resolveRecipientIds the in-app and SMS channels use, so
   * "notify these roles" means the same set of people on every channel.
   * The difference from SMS is the address lookup: a phone number is one
   * column on the user, while a staff member can have several live
   * devices, so the whole batch goes out as one job rather than one per
   * recipient. PUSH_QUEUE/PushWorker (integrations/push) do the sending.
   */
  private async dispatchPush(input: NotifyInput): Promise<void> {
    const recipientIds = await this.inAppNotificationService.resolveRecipientIds(
      {
        type: input.type,
        recipient_user_ids: input.recipient_user_ids,
        roles: input.roles,
        scopes: input.scopes,
      },
    );
    if (recipientIds.length === 0) return;

    const tokens =
      await this.pushDeviceService.getActiveTokensForUsers(recipientIds);

    // Nobody on the staff app yet, or everyone signed out — normal, and
    // not worth a queued job that would resolve to zero sends.
    if (tokens.length === 0) {
      this.logger.debug(
        `Push skipped for type: ${input.type} — no active devices among ${recipientIds.length} recipient(s)`,
      );
      return;
    }

    const { title, body, data } = resolvePushBody(input.type, input.data ?? {});

    await this.pushQueue.add('push.notify', {
      tokens,
      title,
      body,
      data,
      reference: `${input.type}:${recipientIds.join(',')}`,
    });

    this.logger.debug(
      `Push queued for type: ${input.type} to ${tokens.length} device(s)`,
    );
  }

  async deleteNotification(id: number): Promise<void> {
    const notification = await this.notificationRepository.findOne({
      where: { id },
      select: {
        id: true,
        scopes: true,
      },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    const notificationScopes =
      notification.scopes?.length > 0
        ? notification.scopes
        : [NOTIFICATION_SCOPES.USER];

    const canDelete = notificationScopes.every(
      (scope) =>
        scope === NOTIFICATION_SCOPES.SYSTEM ||
        scope === NOTIFICATION_SCOPES.BACKOFFICE,
    );

    if (!canDelete) {
      throw new ForbiddenException(
        'Only system or backoffice notifications can be deleted',
      );
    }

    await this.notificationRepository.delete(id);
    this.logger.debug(`Notification with id ${id} deleted`);
  }

  async getFeed(query: PaginateQuery, user: User) {
    const qb = this.notificationRepository
      .createQueryBuilder('notification')
      .innerJoinAndSelect(
        'notification.recipients',
        'recipient',
        'recipient.user_id = :userId',
        { userId: user.id },
      );

    const paginated = await paginate(query, qb, notificationPaginationConfig);

    return {
      ...paginated,
      data: paginated.data.map((row: Notification) => ({
        id: Number(row.id),
        type: row.type,
        data: row.data,
        is_read: row.recipients[0]?.read_at ? true : false,
        read_at: row.recipients[0]?.read_at
          ? new Date(row.recipients[0].read_at)
          : null,
        scopes: row.scopes,
        created_at: new Date(row.created_at),
      })),
    };
  }

  async getUnreadCount(user: User): Promise<number> {
    return await this.notificationRecipientRepository.count({
      where: { user_id: user.id, read_at: IsNull() },
    });
  }

  async markRead(id: number, user: User): Promise<void> {
    const existing = await this.notificationRecipientRepository.findOne({
      where: { notification_id: id, user_id: user.id },
    });
    if (!existing) {
      throw new BadRequestException('Notification not found for user');
    }
    if (existing.read_at) {
      throw new BadRequestException('Notification already marked as read');
    }

    existing.read_at = new Date();
    await this.notificationRecipientRepository.save(existing);
  }

  async markAllRead(user: User): Promise<void> {
    await this.notificationRecipientRepository
      .createQueryBuilder()
      .update(NotificationRecipient)
      .set({ read_at: new Date() })
      .where('user_id = :userId', { userId: user.id })
      .andWhere('read_at IS NULL')
      .execute();
  }
}
