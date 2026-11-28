import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { GlobalGuard } from './guards/global.guard';
import { ApiAccessModule } from 'src/modules/platform/api-access/api-access.module';
import { PasswordPolicyValidator } from './decorator/password-policy.decorator';
import { AuthModule } from 'src/modules/identity/auth/auth.module';
import { CronLockService } from './services/cron-lock.service';
import { SendCooldownService } from './services/send-cooldown.service';
import { PreProdAccessService } from './services/pre-prod-access.service';
import { BackofficeIpAccessService } from './services/backoffice-ip-access.service';
import { BackofficeIpGuard } from './guards/backoffice-ip.guard';
import { BackofficeNetworkGuard } from './guards/backoffice-network.guard';
import { MaintenanceGuard } from './guards/maintenance.guard';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from 'src/modules/identity/users/entities/user.entity';
import { BackofficeAccessController } from './controllers/backoffice-access.controller';
import { RedisModule } from 'src/modules/integrations/redis/redis.module';
import { AppConfigModule } from 'src/modules/platform/app-config/app-config.module';
import { OrganizationAccessModule } from 'src/modules/identity/organization/organization-access.module';
@Global()
@Module({
  imports: [
    AuthModule,
    RedisModule,
    TypeOrmModule.forFeature([User]),
    AppConfigModule,
    // Bare, like AuthModule's own import of it: MaintenanceGuard passes
    // the secret per-call to JwtService.verify() (same as JwtStrategy
    // does), so there's no default config to register here.
    JwtModule,
    // GlobalGuard composes the API-key chain (see its own comment),
    // so the guards that chain is made of have to be resolvable here.
    ApiAccessModule,
    // For OrganizationGuard, the last step of GlobalGuard.
    OrganizationAccessModule,
  ],
  controllers: [BackofficeAccessController],
  providers: [
    PasswordPolicyValidator,
    GlobalGuard,
    CronLockService,
    PreProdAccessService,
    BackofficeIpAccessService,
    BackofficeIpGuard,
    BackofficeNetworkGuard,
    MaintenanceGuard,
    SendCooldownService,
  ],
  exports: [
    // Re-exported so APP_GUARD's GlobalGuard (built in AppModule) can
    // inject OrganizationGuard.
    OrganizationAccessModule,
    PasswordPolicyValidator,
    GlobalGuard,
    CronLockService,
    PreProdAccessService,
    BackofficeIpAccessService,
    BackofficeIpGuard,
    BackofficeNetworkGuard,
    MaintenanceGuard,
    SendCooldownService,
  ],
})
export class CommonModule {}
