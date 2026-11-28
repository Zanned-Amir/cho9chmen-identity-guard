import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { SMS_QUEUE, type SmsMetadata } from './types/sms.types';
import { SmsService } from './sms.service';
import { AppConfigService } from 'src/modules/platform/app-config/app-config.service';

@Processor(SMS_QUEUE)
@Injectable()
export class SmsWorker extends WorkerHost {
  private readonly logger = new Logger(SmsWorker.name);

  constructor(
    private readonly smsService: SmsService,
    private readonly appConfigService: AppConfigService,
  ) {
    super();
  }

  async process(job: Job<SmsMetadata, any, string>): Promise<void> {
    const { to, body, reference, provider } = job.data;

    // Store-wide kill switch — unlike email, no SMS in this backend is
    // used for OTP/account-security (that's Telegram/email's job), so
    // there's no always-sent exemption needed: every SMS is a real
    // notification. Skipped, not thrown, so a paused message doesn't
    // retry forever or show up as a failed job.
    if (!this.appConfigService.getConfig().sms_notifications_enabled) {
      this.logger.warn(
        `📱 SMS skipped — notifications disabled in store config. To: ${to}, reference: ${reference}`,
      );
      return;
    }

    try {
      await this.smsService.send({ to, body, reference, provider });
    } catch (error) {
      this.logger.error(
        `❌ Error processing SMS job ${job.id} to ${to}: ${error instanceof Error ? error.message : error}`,
        SmsWorker.name,
      );
      throw error;
    }
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job<SmsMetadata, any, string>) {
    this.logger.log(`✅ SMS job ${job.id} completed - sent to ${job.data.to}`, SmsWorker.name);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<SmsMetadata, any, string>, error: Error) {
    this.logger.error(
      `❌ SMS job ${job.id} failed - to ${job.data.to}: ${error.message}`,
      SmsWorker.name,
    );
  }
}
