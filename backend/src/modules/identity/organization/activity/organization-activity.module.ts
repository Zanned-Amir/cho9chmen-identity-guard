import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { OrganizationActivityLog } from './organization-activity-log.entity';
import { OrganizationActivityCron } from './organization-activity.cron';
import { OrganizationActivityService } from './organization-activity.service';

/** Shared by OrganizationModule and InvitationModule, so it imports neither. */
@Module({
  imports: [TypeOrmModule.forFeature([OrganizationActivityLog, User])],
  providers: [OrganizationActivityService, OrganizationActivityCron],
  exports: [OrganizationActivityService],
})
export class OrganizationActivityModule {}
