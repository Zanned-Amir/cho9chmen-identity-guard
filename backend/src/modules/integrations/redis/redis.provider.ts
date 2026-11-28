// redis.provider.ts
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { REDIS_CLIENT, REDIS_SUBSCRIBER } from './constant/redis.constant';
import type { Provider } from '@nestjs/common';

const createRedisClient = (configService: ConfigService) =>
  new Redis({
    host: configService.getOrThrow<string>('REDIS_HOST'),
    port: configService.getOrThrow<number>('REDIS_PORT', 6379),
    password: configService.get<string>('REDIS_PASSWORD'),
    db: configService.getOrThrow<number>('REDIS_DB', 0),
  });

export const RedisProvider: Provider = {
  provide: REDIS_CLIENT,
  useFactory: (configService: ConfigService) =>
    createRedisClient(configService),
  inject: [ConfigService],
};

export const RedisSubscriberProvider: Provider = {
  provide: REDIS_SUBSCRIBER,
  useFactory: (configService: ConfigService) =>
    createRedisClient(configService), // separate connection
  inject: [ConfigService],
};
