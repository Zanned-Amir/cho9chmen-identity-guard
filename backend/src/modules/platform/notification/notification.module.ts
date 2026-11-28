// notification.module.ts
import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Notification } from './in-app/entities/notification.entity';
import { NotificationRecipient } from './in-app/entities/notification-recipient.entity';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { NotificationService } from './notification.service';
import { InAppNotificationService } from './in-app/in-app-notification.service';
import { RedisNotificationPublisher } from './in-app/redis-notification.publisher';
import { RedisNotificationSubscriber } from './in-app/redis-notification.subscriber';
import { SseConnectionRegistry } from './in-app/sse-connection-registry.service';
import { RedisModule } from 'src/modules/integrations/redis/redis.module';
import { CommonModule } from 'src/common/common.module';
import { NotificationController } from './notification.controller';
import { NOTIFICATION_QUEUE } from './types/notification.types';
import { NotificationWorker } from './notification.worker';
import { NotificationCron } from './notification.cron';
import { SMS_QUEUE } from 'src/modules/integrations/sms/types/sms.types';
import { PUSH_QUEUE } from 'src/modules/integrations/push/types/push.types';
import { PushModule } from 'src/modules/integrations/push/push.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Notification, NotificationRecipient, User]),
    BullModule.registerQueue(
      { name: NOTIFICATION_QUEUE },
      { name: SMS_QUEUE },
      { name: PUSH_QUEUE },
    ),
    RedisModule,
    CommonModule,
    // For PushDeviceService: this module resolves recipients into device
    // tokens and owns the registration routes, while PushModule owns
    // delivery. One-way — PushModule knows nothing about notifications.
    PushModule,
  ],
  controllers: [NotificationController],
  providers: [
    NotificationService,
    InAppNotificationService,
    RedisNotificationPublisher,
    RedisNotificationSubscriber,
    SseConnectionRegistry,
    NotificationWorker,
    NotificationCron,
  ],
  exports: [NotificationService],
})
export class NotificationModule {}
