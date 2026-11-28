import { Inject, Injectable, Logger } from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS_CLIENT } from 'src/modules/integrations/redis/constant/redis.constant';

@Injectable()
export class CronLockService {
  private readonly logger = new Logger(CronLockService.name);

  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async runExclusive(
    lockKey: string,
    ttl: number,
    task: () => Promise<void>,
  ): Promise<void> {
    const acquired = await this.redis.set(
      `cron-lock:${lockKey}`,
      process.pid.toString(),
      'EX',
      ttl,
      'NX', // only set if key doesn't exist — atomic!
    );

    if (!acquired) {
      this.logger.debug(
        `[${lockKey}] Skipped — already running on another instance`,
      );
      return;
    }

    try {
      this.logger.log(`[${lockKey}] Lock acquired, executing...`);
      await task();
    } finally {
      await this.redis.del(`cron-lock:${lockKey}`);
      this.logger.log(`[${lockKey}] Lock released`);
    }
  }
}
