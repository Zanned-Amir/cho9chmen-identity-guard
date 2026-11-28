// redis-notification.subscriber.ts
import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import type Redis from 'ioredis';
import { REDIS_SUBSCRIBER } from 'src/modules/integrations/redis/constant/redis.constant';
import { SseConnectionRegistry } from './sse-connection-registry.service';
import {
  NOTIFICATION_REDIS_CHANNEL,
  SSE_EVENT_TYPES,
} from '../constants/notification.constants';
import { NotificationEventPayload } from '../types/notification.types';

@Injectable()
export class RedisNotificationSubscriber
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(RedisNotificationSubscriber.name);
  constructor(
    @Inject(REDIS_SUBSCRIBER)
    private readonly redisSubscriber: Redis,
    private readonly connectionRegistry: SseConnectionRegistry,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.redisSubscriber.subscribe(NOTIFICATION_REDIS_CHANNEL);

    this.redisSubscriber.on('message', (channel: string, message: string) => {
      // Ignore messages from other channels, just in case the subscriber is subscribed to multiple channels in the future
      if (channel !== NOTIFICATION_REDIS_CHANNEL) return;

      try {
        const payload = JSON.parse(message) as NotificationEventPayload;

        this.connectionRegistry.emitToUser(payload.user_id, {
          type: SSE_EVENT_TYPES.NOTIFICATION_CREATED,
          data: payload,
        });
      } catch (error) {
        this.logger.error(
          'Failed to parse notification message: ' +
            message +
            ' Error: ' +
            (error as Error).message,
        );
      }
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.redisSubscriber.unsubscribe(NOTIFICATION_REDIS_CHANNEL);
  }
}
