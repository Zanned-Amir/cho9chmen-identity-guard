import { Module } from '@nestjs/common';
import { RedisModule } from 'src/modules/integrations/redis/redis.module';
import { ServiceStatusController } from './service-status.controller';
import { ServiceStatusService } from './service-status.service';

@Module({
  imports: [RedisModule],
  controllers: [ServiceStatusController],
  providers: [ServiceStatusService],
})
export class ServiceStatusModule {}
