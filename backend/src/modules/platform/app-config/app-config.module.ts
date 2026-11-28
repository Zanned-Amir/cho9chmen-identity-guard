import { Module } from '@nestjs/common';
import { AppConfigService } from './app-config.service';
import { AppConfigController } from './app-config.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppConfig } from './entities/app-config.entity';
import { RedisModule } from 'src/modules/integrations/redis/redis.module';
import { FileReference } from '../files/entities/file.entity';
import { AdminActivityLogModule } from 'src/modules/identity/admin-activity-log/admin-activity-log.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([AppConfig, FileReference]),
    RedisModule,
    AdminActivityLogModule,
  ],
  providers: [AppConfigService],
  controllers: [AppConfigController],
  exports: [AppConfigService],
})
export class AppConfigModule {}
