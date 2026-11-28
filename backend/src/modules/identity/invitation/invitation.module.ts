import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrganizationActivityModule } from 'src/modules/identity/organization/activity/organization-activity.module';
import { OrganizationMember } from 'src/modules/identity/organization/entities/organization-member.entity';
import { Organization } from 'src/modules/identity/organization/entities/organization.entity';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { EMAIL_QUEUE } from 'src/modules/integrations/email/types/email.types';
import { NotificationModule } from 'src/modules/platform/notification/notification.module';
import { Invitation } from './entities/invitation.entity';
import { AdminInvitationController, InvitationController } from './invitation.controller';
import { InvitationCron } from './invitation.cron';
import { InvitationService } from './invitation.service';

// Depends on organization entities, never on OrganizationModule, which
// imports this one to send invitations from /organizations/current.
@Module({
  imports: [
    TypeOrmModule.forFeature([Invitation, Organization, OrganizationMember, User]),
    BullModule.registerQueue({ name: EMAIL_QUEUE }),
    NotificationModule,
    OrganizationActivityModule,
  ],
  controllers: [InvitationController, AdminInvitationController],
  providers: [InvitationService, InvitationCron],
  exports: [InvitationService],
})
export class InvitationModule {}
