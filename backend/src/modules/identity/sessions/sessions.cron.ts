import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { CronLockService } from 'src/common/services/cron-lock.service';
import type { Repository } from 'typeorm';
import { Session } from './entities/session.entity';

@Injectable()
export class SessionsCron {
  private readonly logger = new Logger(SessionsCron.name);

  constructor(
    @InjectRepository(Session)
    private readonly sessionRepo: Repository<Session>,
    private readonly cronLock: CronLockService,
  ) {}

  @Cron('0 2 * * *') // every night at 2AM
  async cleanupRevokedSessions() {
    await this.cronLock.runExclusive(
      'cleanup-revoked-sessions',
      120, // lock for 2 minutes
      async () => {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const { affected } = await this.sessionRepo
          .createQueryBuilder()
          .delete()
          .from(Session)
          .where('revoked_at IS NOT NULL')
          .andWhere('revoked_at <= :date', { date: thirtyDaysAgo })
          .execute();

        this.logger.log(
          `Deleted ${affected} revoked sessions older than 30 days`,
        );
      },
    );
  }
}
