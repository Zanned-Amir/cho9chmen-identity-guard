import { APP_TIMEZONE } from 'src/common/constant/time.constant';
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { CronLockService } from 'src/common/services/cron-lock.service';
import { AdminActivityLog } from './entities/admin-activity-log.entity';

/** Journal d'activité entries are kept for 12 months. */
const RETENTION_MONTHS = 12;
// Small batches keep each DELETE short, so the Journal stays writable while
// a large backlog is cleared.
const BATCH_SIZE = 5000;

@Injectable()
export class AdminActivityLogCron {
  private readonly logger = new Logger(AdminActivityLogCron.name);

  constructor(
    @InjectRepository(AdminActivityLog)
    private readonly adminActivityLogRepository: Repository<AdminActivityLog>,
    private readonly cronLockService: CronLockService,
  ) {}

  @Cron('0 3 * * *', {
    timeZone: APP_TIMEZONE,
  }) // Every day at 3 AM, outside business hours
  async deleteExpiredActivityLogs() {
    await this.cronLockService.runExclusive(
      'admin-activity-log:retention',
      60 * 30,
      async () => {
        const cutoff = new Date();
        cutoff.setMonth(cutoff.getMonth() - RETENTION_MONTHS);

        let deleted = 0;
        let affected = 0;
        do {
          // Ids grow with time, so the oldest rows are the lowest ids and
          // this subquery stops early without an index on created_at.
          const result = await this.adminActivityLogRepository
            .createQueryBuilder()
            .delete()
            .from(AdminActivityLog)
            .where(
              `id IN (SELECT id FROM admin_activity_logs WHERE created_at < :cutoff ORDER BY id LIMIT ${BATCH_SIZE})`,
              { cutoff },
            )
            .execute();
          affected = result.affected ?? 0;
          deleted += affected;
        } while (affected === BATCH_SIZE);

        this.logger.log(
          `Journal retention: ${deleted} entries older than ${cutoff.toISOString()} deleted`,
        );
      },
    );
  }
}
