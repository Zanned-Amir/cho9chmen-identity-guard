// redis-notification.publisher.ts
import { Inject, Injectable } from '@nestjs/common';
import type Redis from 'ioredis';
import { REDIS_CLIENT } from 'src/modules/integrations/redis/constant/redis.constant';
import { NOTIFICATION_REDIS_CHANNEL } from '../constants/notification.constants';
import { NotificationEventPayload } from '../types/notification.types';

@Injectable()
export class RedisNotificationPublisher {
  constructor(
    @Inject(REDIS_CLIENT)
    private readonly redisClient: Redis,
  ) {}

  async publishNotification(payload: NotificationEventPayload): Promise<void> {
    await this.redisClient.publish(
      NOTIFICATION_REDIS_CHANNEL,
      JSON.stringify(payload),
    );
  }
}
