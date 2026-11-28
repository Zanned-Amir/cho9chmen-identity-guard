import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EMAIL_QUEUE } from 'src/modules/integrations/email/types/email.types';
import { RedisModule } from 'src/modules/integrations/redis/redis.module';
import { AppConfigModule } from 'src/modules/platform/app-config/app-config.module';
import { TurnstileModule } from 'src/modules/integrations/turnstile/turnstile.module';
import { TurnstileGuard } from 'src/common/guards/turnstile.guard';
import { AdminActivityLogModule } from '../admin-activity-log/admin-activity-log.module';
import { Session } from '../sessions/entities/session.entity';
import { Role } from '../users/entities/role.entity';
import { User } from '../users/entities/user.entity';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthCron } from './auth.cron';
import { AuthService } from './auth.service';
import { M2FA } from './entites/m2fa.entity';
import { OtpToken } from './entites/otp-token.entity';
import { RefreshToken } from './entites/refresh-token.entity';
import { Token } from './entites/token.entity';
import { AuthorizationGuard } from './guards/authorization.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { JwtRefreshAuthGuard } from './guards/jwt-refresh.guard';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { AuthorizationService } from './services/authorization.service';
import { JwtRefreshStrategy } from './strategies/jwt-refresh.strategy';
import { JwtStrategy } from './strategies/jwt.stratgey';
import { LocalStrategy } from './strategies/local.strategy';
import { WsAuthorizationGuard } from './guards/ws-authorization.guard';
import { WsAuthMiddleware } from './ws/ws-auth.middleware';
import { PushModule } from 'src/modules/integrations/push/push.module';
@Module({
  imports: [
    // Signing out everywhere has to be able to silence the devices.
    PushModule,
    TypeOrmModule.forFeature([User, Role, Session, RefreshToken, M2FA, Token, OtpToken]),
    JwtModule,
    PassportModule,
    UsersModule,
    RedisModule,
    AppConfigModule,
    TurnstileModule,
    AdminActivityLogModule,
    BullModule.registerQueue({
      name: EMAIL_QUEUE,
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthCron,
    AuthService,
    AuthorizationService,
    LocalStrategy,
    JwtStrategy,
    JwtRefreshStrategy,
    LocalAuthGuard,
    JwtRefreshAuthGuard,
    JwtAuthGuard,
    AuthorizationGuard,
    TurnstileGuard,
    WsAuthMiddleware,
    WsAuthorizationGuard,
  ],
  exports: [
    AuthService,
    AuthorizationService,
    JwtAuthGuard,
    AuthorizationGuard,
    WsAuthMiddleware,
    WsAuthorizationGuard,
  ],
})
export class AuthModule {}
