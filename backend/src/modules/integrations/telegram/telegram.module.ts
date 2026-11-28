import { Module } from '@nestjs/common';
import { TelegramService } from './telegram.service';
import { TelegramController } from './telegram.controller';
import { TELEGRAM_QUEUE } from './types/telegram.types';
import { BullModule } from '@nestjs/bullmq';
import { TelegramWorker } from './telegram.worker';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { TelegramLink } from './entities/telegram-link.entity';
import { RedisModule } from 'src/modules/integrations/redis/redis.module';
import { AuthModule } from 'src/modules/identity/auth/auth.module';
@Module({
  imports: [
    TypeOrmModule.forFeature([User, TelegramLink]),
    RedisModule,
    AuthModule,
    BullModule.registerQueue({
      name: TELEGRAM_QUEUE,
    }),
  ],
  providers: [TelegramService, TelegramWorker],
  controllers: [TelegramController],
})
export class TelegramModule {}
