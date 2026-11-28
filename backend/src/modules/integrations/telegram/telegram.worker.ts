import { Injectable, Logger } from '@nestjs/common';
import { TELEGRAM_QUEUE } from './types/telegram.types';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { TelegramService } from './telegram.service';
import type { Job } from 'bullmq';

@Processor(TELEGRAM_QUEUE)
@Injectable()
export class TelegramWorker extends WorkerHost {
  process(job: Job<any, any, string>): Promise<any> {
    const isEnabled =
      this.configService.getOrThrow<boolean>('TELEGRAM_ENABLED');
    if (!isEnabled) {
      this.logger.warn(
        'Telegram integration is disabled. Skipping job processing.',
      );
      return Promise.resolve();
    }
    throw new Error('Method not implemented.');
  }
  private readonly logger = new Logger(TelegramWorker.name);
  constructor(
    private readonly configService: ConfigService,
    private readonly telegramService: TelegramService,
  ) {
    super();
  }
}
