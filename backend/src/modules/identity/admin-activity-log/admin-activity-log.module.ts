import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminActivityLogController } from './admin-activity-log.controller';
import { AdminActivityLogCron } from './admin-activity-log.cron';
import { AdminActivityLogService } from './admin-activity-log.service';
import { AuditLogInterceptor } from './audit-log.interceptor';
import { AdminActivityLog } from './entities/admin-activity-log.entity';

@Module({
  imports: [TypeOrmModule.forFeature([AdminActivityLog])],
  providers: [
    AdminActivityLogService,
    AdminActivityLogCron,
    // Global: acts only on routes marked with @AuditLog.
    { provide: APP_INTERCEPTOR, useClass: AuditLogInterceptor },
  ],
  controllers: [AdminActivityLogController],
  exports: [AdminActivityLogService],
})
export class AdminActivityLogModule {}
