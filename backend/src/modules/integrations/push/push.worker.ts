import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { AppConfigService } from 'src/modules/platform/app-config/app-config.service';
import { PushService } from './push.service';
import { PushDeviceService } from './push-device.service';
import { PUSH_QUEUE, type PushMetadata } from './types/push.types';

@Processor(PUSH_QUEUE)
@Injectable()
export class PushWorker extends WorkerHost {
  private readonly logger = new Logger(PushWorker.name);

  constructor(
    private readonly pushService: PushService,
    private readonly pushDeviceService: PushDeviceService,
    private readonly appConfigService: AppConfigService,
  ) {
    super();
  }

  async process(job: Job<PushMetadata, any, string>): Promise<void> {
    const { tokens, title, body, data, reference, provider } = job.data;

    // Store-wide kill switch, same shape as SmsWorker's. Every push in
    // this backend is a staff notification — none carries an OTP or
    // anything account-security-critical — so there is no always-sent
    // exemption to carve out. Skipped, not thrown, so a paused message
    // doesn't retry forever or show up as a failed job.
    if (!this.appConfigService.getConfig().push_notifications_enabled) {
      this.logger.warn(
        `🔔 Push skipped — notifications disabled in store config. reference: ${reference}`,
      );
      return;
    }

    try {
      const result = await this.pushService.send({
        tokens,
        title,
        body,
        data,
        reference,
        provider,
      });

      // Pruning happens here rather than in PushService because it is a
      // consequence of a *delivery attempt*, not of the send API — a
      // caller sending synchronously should not silently mutate the
      // device registry as a side effect.
      const deadTokens = result.tickets
        .filter((ticket) => ticket.isUnregistered)
        .map((ticket) => ticket.token);

      await this.pushDeviceService.deactivatePushDevices(deadTokens);

      const failed = result.tickets.filter(
        (ticket) => ticket.error && !ticket.isUnregistered,
      );

      if (failed.length > 0) {
        this.logger.warn(
          `🔔 Push job ${job.id} had ${failed.length} rejected ticket(s): ${failed
            .map((ticket) => ticket.error)
            .join('; ')}`,
        );
      }
    } catch (error) {
      this.logger.error(
        `❌ Error processing push job ${job.id} (ref: ${reference}): ${error instanceof Error ? error.message : error}`,
        PushWorker.name,
      );
      throw error;
    }
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job<PushMetadata, any, string>) {
    this.logger.log(
      `✅ Push job ${job.id} completed - ${job.data.tokens.length} device(s), ref: ${job.data.reference}`,
      PushWorker.name,
    );
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<PushMetadata, any, string>, error: Error) {
    this.logger.error(
      `❌ Push job ${job.id} failed - ref: ${job.data.reference}: ${error.message}`,
      PushWorker.name,
    );
  }
}
