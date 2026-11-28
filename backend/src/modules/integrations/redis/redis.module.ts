import { Module } from '@nestjs/common';
import { RedisProvider, RedisSubscriberProvider } from './redis.provider';
import { REDIS_CLIENT, REDIS_SUBSCRIBER } from './constant/redis.constant';

@Module({
  providers: [RedisProvider, RedisSubscriberProvider],
  exports: [REDIS_CLIENT, REDIS_SUBSCRIBER],
})
export class RedisModule {}
