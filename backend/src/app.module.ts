import { join } from 'path';
import * as path from 'path';
import { BullModule } from '@nestjs/bullmq';
import { type MiddlewareConsumer, Module, type NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AcceptLanguageResolver, I18nModule, QueryResolver } from 'nestjs-i18n';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { CommonModule } from './common/common.module';
import { GlobalGuard } from './common/guards/global.guard';
import { LoggerMiddleware } from './common/middleware/logger.middleware';
import { readBooleanEnv, readTriStateEnv } from './common/utils/env.util';
import { validationSchema } from './config/env.config';
import oauthConfig from './config/oauth.config';
import { Invoice } from './modules/billing/invoices/invoice.entity';
import { PaymentWebhookEvent } from './modules/billing/payments/entities/payment-webhook-event.entity';
import { Payment } from './modules/billing/payments/entities/payment.entity';
import { PlanPrice } from './modules/billing/subscriptions/entities/plan-price.entity';
import { Plan } from './modules/billing/subscriptions/entities/plan.entity';
import { Subscription } from './modules/billing/subscriptions/entities/subscription.entity';
import { SlaPolicy } from './modules/helpdesk/entities/sla-policy.entity';
import { TicketEvent } from './modules/helpdesk/entities/ticket-event.entity';
import { TicketMessage } from './modules/helpdesk/entities/ticket-message.entity';
import { TicketTag } from './modules/helpdesk/entities/ticket-tag.entity';
import { Ticket } from './modules/helpdesk/entities/ticket.entity';
// Identity
import { AdminActivityLogModule } from './modules/identity/admin-activity-log/admin-activity-log.module';
import { AdminActivityLog } from './modules/identity/admin-activity-log/entities/admin-activity-log.entity';
import { AuthModule } from './modules/identity/auth/auth.module';
import { M2FA } from './modules/identity/auth/entites/m2fa.entity';
import { OtpToken } from './modules/identity/auth/entites/otp-token.entity';
import { RefreshToken } from './modules/identity/auth/entites/refresh-token.entity';
import { Token } from './modules/identity/auth/entites/token.entity';
import { Invitation } from './modules/identity/invitation/entities/invitation.entity';
import { InvitationModule } from './modules/identity/invitation/invitation.module';
import { OAuthAccount } from './modules/identity/oauth/entities/oauth_account.entity';
import { OauthModule } from './modules/identity/oauth/oauth.module';
import { OrganizationActivityLog } from './modules/identity/organization/activity/organization-activity-log.entity';
import { OrganizationConfig } from './modules/identity/organization/entities/organization-config.entity';
import { OrganizationMember } from './modules/identity/organization/entities/organization-member.entity';
import { OrganizationRequest } from './modules/identity/organization/entities/organization-request.entity';
import { OrganizationRole } from './modules/identity/organization/entities/organization-role.entity';
import { Organization } from './modules/identity/organization/entities/organization.entity';
import { OrganizationModule } from './modules/identity/organization/organization.module';
import { Session } from './modules/identity/sessions/entities/session.entity';
import { SessionsModule } from './modules/identity/sessions/sessions.module';
import { SystemLogModule } from './modules/identity/system-log/system-log.module';
import { AppTeamsModule } from './modules/identity/teams/app-teams.module';
import { TeamMember } from './modules/identity/teams/entities/team-member.entity';
import { Team } from './modules/identity/teams/entities/team.entity';
import { Role } from './modules/identity/users/entities/role.entity';
import { UserAddress } from './modules/identity/users/entities/user-address.entity';
import { UserSettings } from './modules/identity/users/entities/user-settings.entity';
import { User } from './modules/identity/users/entities/user.entity';
import { UsersModule } from './modules/identity/users/users.module';
// Integrations
import { EmailModule } from './modules/integrations/email/email.module';
import { PushDevice } from './modules/integrations/push/entities/push-device.entity';
import { PushModule } from './modules/integrations/push/push.module';
import { RedisModule } from './modules/integrations/redis/redis.module';
import { SmsModule } from './modules/integrations/sms/sms.module';
import { TelegramLink } from './modules/integrations/telegram/entities/telegram-link.entity';
import { TelegramModule } from './modules/integrations/telegram/telegram.module';
// Platform
import { ActivityLogModule } from './modules/platform/activity-log/activity-log.module';
import { ActivityLog } from './modules/platform/activity-log/entities/activity-log.entity';
import { ApiAccessModule } from './modules/platform/api-access/api-access.module';
import { ApiKey } from './modules/platform/api-access/entities/api-key.entity';
import { ExternalApiModule } from './modules/platform/api-access/external-api.module';
import { AppConfigModule } from './modules/platform/app-config/app-config.module';
import { AppConfig } from './modules/platform/app-config/entities/app-config.entity';
import { FileReference } from './modules/platform/files/entities/file.entity';
import { FilesModule } from './modules/platform/files/files.module';
import type { FilesModuleOptions } from './modules/platform/files/types/files.types';
import { NotificationRecipient } from './modules/platform/notification/in-app/entities/notification-recipient.entity';
import { Notification } from './modules/platform/notification/in-app/entities/notification.entity';
import { NotificationModule } from './modules/platform/notification/notification.module';
import { RealtimeModule } from './modules/platform/realtime/realtime.module';
import { ServiceStatusModule } from './modules/platform/service-status/service-status.module';
import { SecurityModule } from './modules/security/security.module';
// Security
import { GuardDailyStat } from './modules/security/shield/entities/guard-daily-stat.entity';
import { ConfirmedFakeDomain } from './modules/security/shield/entities/confirmed-fake-domain.entity';
import { GuardFeedback } from './modules/security/shield/entities/guard-feedback.entity';
import { GuardPushDevice } from './modules/security/shield/entities/guard-push-device.entity';
import { GuardPolicy } from './modules/security/shield/entities/guard-policy.entity';
import { OrganizationGuardSettings } from './modules/security/shield/entities/organization-guard-settings.entity';
import { ProtectedBrand } from './modules/security/shield/entities/protected-brand.entity';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema,
      load: [oauthConfig],
      validationOptions: {
        allowUnknown: true,
        abortEarly: false,
      },
    }),
    I18nModule.forRoot({
      fallbackLanguage: 'en',
      loaderOptions: {
        path: path.join(process.cwd(), 'src/i18n/'),
        watch: true,
      },

      viewEngine: 'hbs',
      typesOutputPath: join(__dirname, '../src/i18n/generated/i18n.generated.ts'),
      resolvers: [new QueryResolver(['lang']), new AcceptLanguageResolver()],
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        return {
          type: 'postgres',
          host: configService.getOrThrow<string>('DATABASE_HOST'),
          port: configService.getOrThrow<number>('DATABASE_PORT'),
          username: configService.getOrThrow<string>('DATABASE_USER'),
          password: configService.getOrThrow<string>('DATABASE_PASSWORD'),
          database: configService.getOrThrow<string>('DATABASE_NAME'),
          entities: [
            // Identity
            User,
            Role,
            UserSettings,
            UserAddress,
            Session,
            Token,
            RefreshToken,
            OtpToken,
            M2FA,
            OAuthAccount,
            Team,
            TeamMember,
            AdminActivityLog,
            Organization,
            OrganizationMember,
            OrganizationConfig,
            OrganizationRole,
            OrganizationRequest,
            OrganizationActivityLog,

            // Billing
            Invoice,
            Payment,
            PaymentWebhookEvent,
            Plan,
            PlanPrice,
            Subscription,

            // Helpdesk
            Ticket,
            TicketMessage,
            TicketEvent,
            TicketTag,
            SlaPolicy,
            Invitation,

            // Integrations
            TelegramLink,
            PushDevice,

            // Platform
            AppConfig,
            FileReference,
            Notification,
            NotificationRecipient,
            ActivityLog,
            // Registered here as well as in ApiAccessModule's forFeature:
            // this list is what the DataSource builds metadata from.
            ApiKey,

            // Security (Identity Guard)
            ProtectedBrand,
            GuardPolicy,
            OrganizationGuardSettings,
            GuardDailyStat,
            GuardFeedback,
            GuardPushDevice,
            ConfirmedFakeDomain,
          ],
          // Explicit, like DATABASE_SSL. 'auto' is the old rule (on
          // outside production). A fresh production-mode box has no
          // schema and no baseline migration to build one, so bringing
          // it up needs a single deliberate sync — and doing that by
          // temporarily lying about NODE_ENV would also flip cookie
          // security and Swagger along with it.
          synchronize: readTriStateEnv(
            configService,
            'DATABASE_SYNCHRONIZE',
            configService.getOrThrow<string>('NODE_ENV') !== 'production'
          ),
          // Same rule as database/datasource.ts, so the app and the
          // migration CLI connect the same way.
          ssl: readTriStateEnv(
            configService,
            'DATABASE_SSL',
            configService.getOrThrow<string>('NODE_ENV') === 'production'
          )
            ? {
                rejectUnauthorized: readBooleanEnv(
                  configService,
                  'DATABASE_SSL_REJECT_UNAUTHORIZED',
                  true
                ),
              }
            : false,
          cache: {
            type: 'ioredis',
            options: {
              host: configService.getOrThrow<string>('REDIS_HOST'),
              port: configService.getOrThrow<number>('REDIS_PORT'),
              password: configService.getOrThrow<string>('REDIS_PASSWORD'),
            },
          },
        };
      },
    }),
    FilesModule.registerAsync({
      useFactory: (configService: ConfigService): FilesModuleOptions => ({
        provider: configService.getOrThrow<'s3' | 'minio' | 'rustfs'>('S3_PROVIDER'),
      }),
      inject: [ConfigService],
    }),
    BullModule.forRootAsync({
      useFactory: (configService: ConfigService) => {
        return {
          connection: {
            host: configService.getOrThrow<string>('BULLMQ_REDIS_HOST'),
            port: configService.getOrThrow<number>('BULLMQ_REDIS_PORT'),
            password: configService.getOrThrow<string>('BULLMQ_REDIS_PASSWORD'),
            db: configService.getOrThrow<number>('BULLMQ_REDIS_DB'),
          },
        };
      },
      inject: [ConfigService],
    }),
    EventEmitterModule.forRoot(),
    ScheduleModule.forRoot(),
    CommonModule,
    RedisModule,
    // Identity
    UsersModule,
    AuthModule,
    SessionsModule,
    OauthModule,
    AppTeamsModule,
    OrganizationModule,
    InvitationModule,
    AdminActivityLogModule,
    SystemLogModule,
    // Integrations
    EmailModule,
    SmsModule,
    PushModule,
    TelegramModule,
    // Platform
    AppConfigModule,
    ApiAccessModule,
    ExternalApiModule,
    NotificationModule,
    ActivityLogModule,
    ServiceStatusModule,
    RealtimeModule,
    // Billing and Helpdesk come from our starter and belong to other tracks (Protection-only
    // submission): their modules and routes are off. Entities stay registered so the schema and seeds work.
    // Security
    SecurityModule,
  ],
  controllers: [AppController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: GlobalGuard,
    },

    AppService,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LoggerMiddleware).forRoutes('*');
  }
}
