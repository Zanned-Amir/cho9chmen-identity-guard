import { APP_TIMEZONE } from 'src/common/constant/time.constant';
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { CronLockService } from 'src/common/services/cron-lock.service';
import { DataSource, LessThan, type Repository } from 'typeorm';
import { M2FA } from './entites/m2fa.entity';
import { OtpToken } from './entites/otp-token.entity';
import { RefreshToken } from './entites/refresh-token.entity';
import { Token } from './entites/token.entity';

@Injectable()
export class AuthCron {
  private logger = new Logger(AuthCron.name);
  constructor(
    @InjectRepository(OtpToken)
    private readonly OtpTokenRepository: Repository<OtpToken>,
    @InjectRepository(RefreshToken)
    private readonly RefreshTokenRepository: Repository<RefreshToken>,
    @InjectRepository(Token)
    private readonly TokenRepository: Repository<Token>,
    @InjectRepository(M2FA)
    private readonly M2FARepository: Repository<M2FA>,
    private readonly dataSource: DataSource,
    private readonly cronLockService: CronLockService,
  ) {}

  @Cron('0 0 * * *', {
    timeZone: APP_TIMEZONE,
  }) // Runs every day at midnight
  async DailyCleanup() {
    const now = new Date();

    await this.cronLockService.runExclusive(
      'auth:daily_cleanup',
      60 * 10,
      async () => {
        await this.dataSource.transaction(async (manager) => {
          const res1 = await manager.delete(OtpToken, {
            expires_at: LessThan(now),
          });
          const res2 = await manager.delete(RefreshToken, {
            expires_at: LessThan(now),
          });
          const res3 = await manager.delete(Token, {
            expires_at: LessThan(now),
          });

          this.logger.log(
            `Daily cleanup completed: ${res1.affected} OTP tokens, ${res2.affected} refresh tokens, ${res3.affected} access tokens removed`,
          );
        });
      },
    );
  }
}
