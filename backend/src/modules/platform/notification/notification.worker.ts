import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Injectable, Logger } from '@nestjs/common';
import {
  NOTIFICATION_QUEUE,
  type NotificationEventPayload,
} from './types/notification.types';
import { RedisNotificationPublisher } from './in-app/redis-notification.publisher';

@Processor(NOTIFICATION_QUEUE)
@Injectable()
export class NotificationWorker extends WorkerHost {
  private readonly logger = new Logger(NotificationWorker.name);

  constructor(private readonly publisher: RedisNotificationPublisher) {
    super();
  }

  async process(
    job: Job<NotificationEventPayload, any, string>,
  ): Promise<void> {
    const payload = job.data;

    try {
      await this.publisher.publishNotification(payload);
      this.logger.log(
        `Notification ${payload.notification_id} queued for user ${payload.user_id}`,
        NotificationWorker.name,
      );
    } catch (error) {
      this.logger.error(
        `❌ Error processing notification job ${job.id}: ${error instanceof Error ? error.message : error}`,
        NotificationWorker.name,
      );
      throw error;
    }
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job<NotificationEventPayload, any, string>) {
    this.logger.log(
      `✅ Notification job ${job.id} completed - notification ${job.data.notification_id} sent to user ${job.data.user_id}`,
      NotificationWorker.name,
    );
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<NotificationEventPayload, any, string>, error: Error) {
    this.logger.error(
      `❌ Notification job ${job.id} failed - notification ${job.data.notification_id} to user ${job.data.user_id}: ${error.message}`,
      NotificationWorker.name,
    );
  }
}
