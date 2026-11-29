import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from 'src/modules/identity/auth/auth.module';
import { OrganizationModule } from 'src/modules/identity/organization/organization.module';
import { UsersModule } from 'src/modules/identity/users/users.module';
import { PushModule } from 'src/modules/integrations/push/push.module';
import { OrganizationMember } from '../identity/organization/entities/organization-member.entity';
import { EMAIL_QUEUE } from '../integrations/email/types/email.types';
import { NotificationModule } from '../platform/notification/notification.module';
import { AiAnalyzerService } from './analysis/ai-analyzer.service';
import { HeuristicsService } from './analysis/heuristics.service';
import { ConfirmedFakeDomain } from './shield/entities/confirmed-fake-domain.entity';
import { GuardCompanyRequest } from './shield/entities/guard-company-request.entity';
import { GuardDailyStat } from './shield/entities/guard-daily-stat.entity';
import { GuardDevice } from './shield/entities/guard-device.entity';
import { GuardFeedback } from './shield/entities/guard-feedback.entity';
import { GuardMemberCode } from './shield/entities/guard-member-code.entity';
import { GuardPolicy } from './shield/entities/guard-policy.entity';
import { GuardPricing } from './shield/entities/guard-pricing.entity';
import { OrganizationGuardSettings } from './shield/entities/organization-guard-settings.entity';
import { ProtectedBrand } from './shield/entities/protected-brand.entity';
import { GuardAlertService } from './shield/guard-alert.service';
import { GuardCompanyRequestService } from './shield/guard-company-request.service';
import { GuardConfigService } from './shield/guard-config.service';
import { GuardEnrollmentService } from './shield/guard-enrollment.service';
import { GuardFeedbackService } from './shield/guard-feedback.service';
import { GuardKeyVaultService } from './shield/guard-key-vault.service';
import { GuardMemberCodeService } from './shield/guard-member-code.service';
import { GuardNotifierService } from './shield/guard-notifier.service';
import { GuardPricingService } from './shield/guard-pricing.service';
import { GuardPushService } from './shield/guard-push.service';
import { GuardStatsService } from './shield/guard-stats.service';
import { PageAnalyzerService } from './shield/page-analyzer.service';
import {
  AdminShieldController,
  OrganizationShieldController,
  ShieldController,
} from './shield/shield.controller';
import { ShieldService } from './shield/shield.service';

/**
 * Cho9chmen Identity Guard (Protection track): the credential firewall's
 * backend — brand registry, guard policy, company settings, page checks and
 * aggregate counters.
 *
 * The older scans / threat-intel / simulations code belongs to other tracks
 * and is deliberately not registered here.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      ProtectedBrand,
      GuardPolicy,
      OrganizationGuardSettings,
      GuardDailyStat,
      GuardFeedback,
      GuardCompanyRequest,
      GuardPricing,
      GuardMemberCode,
      GuardDevice,
      ConfirmedFakeDomain,
      OrganizationMember,
    ]),
    NotificationModule,
    BullModule.registerQueue({ name: EMAIL_QUEUE }),
    PushModule,
    UsersModule,
    OrganizationModule,
    AuthModule,
  ],
  controllers: [ShieldController, AdminShieldController, OrganizationShieldController],
  providers: [
    HeuristicsService,
    AiAnalyzerService,
    GuardConfigService,
    GuardStatsService,
    GuardKeyVaultService,
    GuardFeedbackService,
    GuardPricingService,
    GuardMemberCodeService,
    GuardEnrollmentService,
    GuardCompanyRequestService,
    GuardPushService,
    GuardAlertService,
    GuardNotifierService,
    PageAnalyzerService,
    ShieldService,
  ],
  exports: [GuardConfigService, ShieldService],
})
export class SecurityModule {}
