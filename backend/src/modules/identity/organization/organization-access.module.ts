import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrganizationMember } from './entities/organization-member.entity';
import { OrganizationGuard } from './guards/organization.guard';

/**
 * Just the guard layer, for the same reason as ApiAccessModule: GlobalGuard
 * runs OrganizationGuard, so CommonModule imports this module, and anything
 * it imported would sit on every request path. Importing the feature module
 * (which needs notifications, invitations…) here would close a cycle
 * CommonModule -> Organization -> Notification -> CommonModule.
 */
@Module({
  imports: [TypeOrmModule.forFeature([OrganizationMember])],
  providers: [OrganizationGuard],
  exports: [OrganizationGuard],
})
export class OrganizationAccessModule {}
