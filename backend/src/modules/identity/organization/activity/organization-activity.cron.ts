import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { APP_TIMEZONE } from 'src/common/constant/time.constant';
import { CronLockService } from 'src/common/services/cron-lock.service';
import { OrganizationActivityService } from './organization-activity.service';

@Injectable()
export class OrganizationActivityCron {
  private readonly logger = new Logger(OrganizationActivityCron.name);

  constructor(
    private readonly activityService: OrganizationActivityService,
    private readonly cronLockService: CronLockService,
    private readonly configService: ConfigService
  ) {}

  /** Daily at 4 AM; ORGANIZATION_ACTIVITY_RETENTION_DAYS=0 keeps everything. */
  @Cron('0 4 * * *', { timeZone: APP_TIMEZONE })
  async applyRetention() {
    const days = this.configService.getOrThrow<number>('ORGANIZATION_ACTIVITY_RETENTION_DAYS');
    if (days <= 0) return;

    await this.cronLockService.runExclusive(
      'organization_activity:retention',
      60 * 30,
      async () => {
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - days);
        const deleted = await this.activityService.deleteOlderThan(cutoff);
        if (deleted) {
          this.logger.log(
            `Retention: deleted ${deleted} organization activity entries older than ${days} days`
          );
        }
      }
    );
  }
}
