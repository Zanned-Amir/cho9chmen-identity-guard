import { Module } from '@nestjs/common';
import { InAppNotificationService } from './in-app-notification.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationRecipient } from './entities/notification-recipient.entity';
import { Notification } from './entities/notification.entity';
@Module({
  imports: [TypeOrmModule.forFeature([Notification, NotificationRecipient])],
  providers: [InAppNotificationService],
})
export class InAppNotificationModule {}
