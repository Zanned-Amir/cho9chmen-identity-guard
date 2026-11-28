import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CommonModule } from 'src/common/common.module';
import { AdminActivityLogModule } from '../admin-activity-log/admin-activity-log.module';
import { Session } from './entities/session.entity';
import { RevokeSessionGuard } from './guards/revoke-session.guard';
import { SessionsController } from './sessions.controller';
import { SessionsCron } from './sessions.cron';
import { SessionsService } from './sessions.service';
import { PushModule } from 'src/modules/integrations/push/push.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Session]),
    CommonModule,
    AdminActivityLogModule,
    // Revoking a session retires the handset it was signed in on.
    PushModule,
  ],
  providers: [SessionsService, RevokeSessionGuard, SessionsCron],
  controllers: [SessionsController],
})
export class SessionsModule {}
