import { APP_TIMEZONE } from 'src/common/constant/time.constant';
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { DataSource, LessThan } from 'typeorm';
import { Notification } from './in-app/entities/notification.entity';
import { NotificationRecipient } from './in-app/entities/notification-recipient.entity';
import { CronLockService } from 'src/common/services/cron-lock.service';

@Injectable()
export class NotificationCron {
  private readonly logger = new Logger(NotificationCron.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly cronLockService: CronLockService,
  ) {}

  /**
   * Clean up notifications older than 60 days
   * Runs daily at 3 AM (APP_TIMEZONE)
   */
  @Cron('0 3 * * *', { timeZone: APP_TIMEZONE })
  async cleanupOldNotifications() {
    await this.cronLockService.runExclusive(
      'notification:cleanup_old',
      60 * 10,
      async () => {
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - 60);

        const result = await this.dataSource
          .createQueryBuilder()
          .delete()
          .from(Notification)
          .where('created_at < :cutoff', { cutoff })
          .execute();

        this.logger.log(
          `Notification cleanup completed: ${result.affected ?? 0} notifications removed`,
        );
      },
    );
  }
}
