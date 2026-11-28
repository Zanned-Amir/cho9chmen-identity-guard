import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EMAIL_QUEUE } from 'src/modules/integrations/email/types/email.types';
import { FileReference } from 'src/modules/platform/files/entities/file.entity';
import { AppConfigModule } from 'src/modules/platform/app-config/app-config.module';
import { AdminActivityLogModule } from '../admin-activity-log/admin-activity-log.module';
import { Token } from '../auth/entites/token.entity';
import { Role } from './entities/role.entity';
import { UserAddress } from './entities/user-address.entity';
import { UserSettings } from './entities/user-settings.entity';
import { User } from './entities/user.entity';
import { UserLevelGuard } from './guard/user-level.guard';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { PushModule } from 'src/modules/integrations/push/push.module';

@Module({
  imports: [
    // Suspending or deleting an account silences its devices.
    PushModule,
    TypeOrmModule.forFeature([
      User,
      Role,
      Token,
      UserSettings,
      UserAddress,
      FileReference,
    ]),
    BullModule.registerQueue({
      name: EMAIL_QUEUE,
    }),
    AppConfigModule,
    AdminActivityLogModule,
  ],
  providers: [UsersService, UserLevelGuard],
  controllers: [UsersController],
  exports: [UsersService],
})
export class UsersModule {}
