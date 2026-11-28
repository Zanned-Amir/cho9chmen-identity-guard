import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InvitationModule } from 'src/modules/identity/invitation/invitation.module';
import { NotificationModule } from 'src/modules/platform/notification/notification.module';
import { OrganizationActivityModule } from './activity/organization-activity.module';
import { AdminOrganizationController } from './admin-organization.controller';
import { OrganizationConfig } from './entities/organization-config.entity';
import { OrganizationMember } from './entities/organization-member.entity';
import { OrganizationRequest } from './entities/organization-request.entity';
import { OrganizationRole } from './entities/organization-role.entity';
import { Organization } from './entities/organization.entity';
import {
  AdminOrganizationRequestController,
  OrganizationRequestController,
} from './organization-request.controller';
import { OrganizationRequestService } from './organization-request.service';
import { OrganizationRoleService } from './organization-role.service';
import { OrganizationController } from './organization.controller';
import { OrganizationService } from './organization.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Organization,
      OrganizationMember,
      OrganizationConfig,
      OrganizationRole,
      OrganizationRequest,
    ]),
    InvitationModule,
    NotificationModule,
    OrganizationActivityModule,
  ],
  controllers: [
    OrganizationController,
    AdminOrganizationController,
    OrganizationRequestController,
    AdminOrganizationRequestController,
  ],
  providers: [OrganizationService, OrganizationRoleService, OrganizationRequestService],
  exports: [OrganizationService],
})
export class OrganizationModule {}
