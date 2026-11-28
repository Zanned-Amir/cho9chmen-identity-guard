import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { JwtSignOptions } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import type { Response } from 'express';
import type { Redis } from 'ioredis';
import ms, { type StringValue } from 'ms';
import { AppException } from 'src/common/errors/app.exception';
import { ERROR_CODE } from 'src/common/errors/error-codes';
import { REDIS_CLIENT } from 'src/modules/integrations/redis/constant/redis.constant';
import { DataSource, Not, type QueryRunner, type Repository } from 'typeorm';
import { Session } from '../sessions/entities/session.entity';
import { SESSION_REVOC_R, SESSION_SCOPE } from '../sessions/types/session.types';
import { Role } from '../users/entities/role.entity';
import { User } from '../users/entities/user.entity';
import { ACCOUNT_STATUS, hasInternalRole } from '../users/types/users.types';
import { UsersService } from '../users/users.service';
import {
  EXPIRED_CHANGE_EMAIL,
  EXPIRED_CONFIRM_EMAIL,
  EXPIRED_FORCED_PASSWORD_RESET,
  EXPIRED_OTP_EMAIL,
  EXPIRED_RESET_PASSWORD,
  REFRESH_TOKEN_REUSE_GRACE_MS,
  SALT_ROUNDS,
  TOTP_PERIOD,
  TOTP_WINDOW,
} from './constant/auth.constant';
import type { RegisterDto } from './dto/register.dto';
import type { SessionDto } from './dto/session.dto';
import { M2FA } from './entites/m2fa.entity';
import { RefreshToken } from './entites/refresh-token.entity';
import { Token } from './entites/token.entity';
import type { AccessTokenPayload } from './types/auth.interfaces';
import {
  AUTH_ACTION,
  type M2FAMethod,
  M2FA_METHOD,
  OTP_TYPE,
  RL_ACTION,
  TOKEN_TYPE,
} from './types/auth.types';

import * as crypto from 'crypto';
import { InjectQueue } from '@nestjs/bullmq';
import type { Queue } from 'bullmq';
import * as OTPAuth from 'otpauth';
import * as QRCode from 'qrcode';
import * as speakeasy from 'speakeasy';
import type { PermissionRequirement } from 'src/common/decorator/permissions.decorator';
import {
  EMAIL_QUEUE,
  EMAIL_SUBJECTS,
  EMAIL_TEMPLATES,
} from 'src/modules/integrations/email/types/email.types';
import { AppConfigService } from 'src/modules/platform/app-config/app-config.service';
import { UAParser } from 'ua-parser-js';
import { AdminActivityLogService } from '../admin-activity-log/admin-activity-log.service';
import { PreProdAccessService } from 'src/common/services/pre-prod-access.service';
import type { OptionUserDto } from '../users/dto/option-user.dto';
import type { UpdateUserSettingsMeDto } from '../users/dto/update-settings.dto';
import type { UpdateUserMeDto } from '../users/dto/update-user.dto';
import { OtpToken } from './entites/otp-token.entity';
import { PushDeviceService } from 'src/modules/integrations/push/push-device.service';
import { authCookieName, refreshCookieName } from './auth-cookies';
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private config: {
    jwt_secret: string;
    jwt_expiration: string;
    jwt_refresh_secret: string;
    jwt_refresh_expiration: string;
  };
  constructor(
    @InjectRepository(Session)
    private readonly sessionRepository: Repository<Session>,
    @InjectRepository(Role)
    private readonly roleRepository: Repository<Role>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepository: Repository<RefreshToken>,
    @InjectRepository(M2FA)
    private readonly m2faRepository: Repository<M2FA>,
    @InjectRepository(Token)
    private readonly tokenRepository: Repository<Token>,
    @InjectRepository(OtpToken)
    private readonly otpTokenRepository: Repository<OtpToken>,
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
    private readonly usersService: UsersService,
    @InjectQueue(EMAIL_QUEUE) private emailQueue: Queue,
    @Inject(REDIS_CLIENT) private readonly redisClient: Redis,
    private readonly AppConfigService: AppConfigService,
    private readonly adminActivityLogService: AdminActivityLogService,
    private readonly preProdAccessService: PreProdAccessService,
    private readonly pushDeviceService: PushDeviceService,
  ) {
    this.config = {
      jwt_secret: this.configService.getOrThrow<string>('JWT_SECRET'),
      jwt_expiration: this.configService.getOrThrow<string>('JWT_EXPIRES_IN'),
      jwt_refresh_secret:
        this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
      jwt_refresh_expiration: this.configService.getOrThrow<string>(
        'JWT_REFRESH_EXPIRES_IN',
      ),
    };
  }

  private async nextAction(
    user: User,
    queryRunner: QueryRunner,
  ): Promise<{ actions: string[]; meta: Record<string, unknown> }> {
    const meta: Record<string, unknown> = {};
    const actions: string[] = [];

    // 1. CHECK FOR BANS
    if (user.status === ACCOUNT_STATUS.suspended) {
      actions.push(AUTH_ACTION.banned);
      return { actions, meta };
    }

    // 2. INACTIVE ACCOUNT
    if (user.status === ACCOUNT_STATUS.inactive) {
      await this.setUserStatusActive(user.id, queryRunner);
      user.status = ACCOUNT_STATUS.active;
      actions.push(AUTH_ACTION.inactivate_account);
    }

    // 3. SECURITY REQUIREMENTS
    if (user.password_reset_required) {
      const token = await this.generateForcedPasswordResetToken(
        user.id,
        queryRunner,
      );
      meta.reset_forced_token = token;
      actions.push(AUTH_ACTION.reset_password);
    }

    // 4. VERIFICATION
    if (!user.is_verified) {
      actions.push(AUTH_ACTION.verify_email);
    }

    // 5. DEACTIVATED
    if (user.status === ACCOUNT_STATUS.deactivated) {
      actions.push(AUTH_ACTION.activate_account);
      return { actions, meta };
    }

    // 6. M2FA
    if (user.is_m2fa_enabled) {
      actions.push(AUTH_ACTION.m2fa_setup);
    }

    return { actions, meta };
  }

  private async setUserStatusActive(
    user_id: number,
    queryRunner: QueryRunner,
  ): Promise<void> {
    const result = await queryRunner.manager.update(User, user_id, {
      status: ACCOUNT_STATUS.active,
    });

    if (!result.affected) {
      this.logger.warn(`Auto-activation failed for user ${user_id}`);
    }
  }

  private async checkRateLimit(user_id: number, action: string) {
    return;
    const hourKey = `rate-limit:${action}:${user_id}:hour`;
    const dayKey = `rate-limit:${action}:${user_id}:day`;

    // Increment counters atomically
    const [hourCount, dayCount] = await Promise.all([
      this.redisClient.incr(hourKey),
      this.redisClient.incr(dayKey),
    ]);

    // Set expiration on first request
    if (hourCount === 1) {
      await this.redisClient.expire(hourKey, 3600); // 1 hour
    }
    if (dayCount === 1) {
      await this.redisClient.expire(dayKey, 86400); // 24 hours
    }

    // Check limits
    if (hourCount > 5) {
      throw new HttpException(
        'Too many requests. Try again in 1 hour.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    if (dayCount > 10) {
      throw new HttpException(
        'Daily limit exceeded. Try again tomorrow.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return { hourCount, dayCount };
  }

  /**
   * Cookie attributes for every auth cookie this service sets.
   *
   * COOKIE_DOMAIN is what makes a split-subdomain deployment work. With
   * the API on api.dev.example.tn and the app on dev.dev.example.tn, a
   * cookie set without a domain is host-only: the browser sends it to
   * the API but never to the frontend, so the frontend's own SSR loaders
   * see an anonymous visitor and bounce every signed-in page to login.
   * Setting ".dev.example.tn" shares it across both.
   *
   * Leave it empty when the API and the app share one host — a host-only
   * cookie is the tighter choice, and there is nothing to share it with.
   */
  private getCookieOptions() {
    const isProduction =
      this.configService.getOrThrow<string>('NODE_ENV') === 'production';

    const domain = this.configService
      .getOrThrow<string>('COOKIE_DOMAIN')
      .trim();

    // 'none' is only required for genuinely cross-*site* requests, and it
    // forces secure:true. Subdomains of one registrable domain are
    // same-site, so 'lax' is both sufficient and tighter there — which is
    // why this is configurable rather than pinned to the environment.
    const configuredSameSite = this.configService
      .getOrThrow<string>('COOKIE_SAMESITE')
      .trim()
      .toLowerCase();

    const sameSite = (
      configuredSameSite === 'auto'
        ? isProduction
          ? 'none'
          : 'lax'
        : configuredSameSite
    ) as 'lax' | 'strict' | 'none';

    const options: {
      httpOnly: boolean;
      secure: boolean;
      sameSite: 'lax' | 'strict' | 'none';
      domain?: string;
    } = {
      httpOnly: true,
      // SameSite=None is invalid without Secure; browsers drop such a
      // cookie silently, which looks exactly like a broken login.
      secure: isProduction || sameSite === 'none',
      sameSite,
    };

    if (domain) options.domain = domain;

    return options;
  }

  /** Removes the session cookies, with the same options they were set with. */
  clearAuthCookies(response: Response) {
    const cookieOptions = this.getCookieOptions();
    response.clearCookie(authCookieName(), cookieOptions);
    response.clearCookie(refreshCookieName(), cookieOptions);
  }

  private generateTokens(payload: AccessTokenPayload) {
    const jwtOptions: JwtSignOptions = {
      secret: this.config.jwt_secret,
      expiresIn: this.config.jwt_expiration as StringValue,
    };
    const access_token = this.jwtService.sign(payload, jwtOptions);

    const ac_expires_in_ms = ms(this.config.jwt_expiration as StringValue) || 0;

    const refreshJwtOptions: JwtSignOptions = {
      secret: this.config.jwt_refresh_secret,
      expiresIn: this.config.jwt_refresh_expiration as StringValue,
    };

    // jti: a JWT is otherwise just header+payload+iat, and `iat` only has
    // one-second resolution. Two calls into this method for the same
    // session within the same second — a refresh fired right after login,
    // or two refresh requests racing — sign byte-identical tokens, and
    // refresh_tokens.token has a UNIQUE constraint: the second insert then
    // fails with a 23505 conflict, the whole /auth/c/refresh call 409s, and
    // the client (which treats any refresh failure as "session really is
    // over") shows "session expired" for a session that was perfectly
    // fine. A random id per token removes the collision at its source
    // instead of working around it downstream.
    const refresh_token = this.jwtService.sign(
      { ...payload, jti: crypto.randomUUID() },
      refreshJwtOptions,
    );

    const rf_expires_in_ms =
      ms(this.config.jwt_refresh_expiration as StringValue) || 0;

    const access_token_expires_at = new Date(Date.now() + ac_expires_in_ms);
    const refresh_token_expires_at = new Date(Date.now() + rf_expires_in_ms);
    const session_expires_at = new Date(
      Date.now() + rf_expires_in_ms + ms('1h'),
    );

    return {
      access_token,
      refresh_token,
      access_token_expires_at,
      refresh_token_expires_at,
      session_expires_at,
    };
  }

  private generateAccessToken(payload: AccessTokenPayload) {
    const ac_expires_in_ms = ms(this.config.jwt_expiration as StringValue);

    const access_token_expires_at = new Date(Date.now() + ac_expires_in_ms);

    const jwtOptions: JwtSignOptions = {
      secret: this.config.jwt_secret,
      expiresIn: this.config.jwt_expiration as StringValue,
    };

    const access_token = this.jwtService.sign(payload, jwtOptions);

    return {
      access_token,
      access_token_expires_at,
    };
  }

  /**
   * A client that declares its own type wins over UA sniffing.
   *
   * Only the values below are accepted, so the header cannot write
   * arbitrary text into the column, and anything unrecognised falls
   * through to the existing parsing rather than being trusted.
   */
  private static readonly DECLARED_DEVICE_TYPES = new Set([
    'mobile',
    'tablet',
    'desktop',
  ]);

  private resolveDeviceType(
    userAgent?: string | null,
    declaredType?: string | null,
  ): string {
    const declared = declaredType?.trim().toLowerCase();
    if (declared && AuthService.DECLARED_DEVICE_TYPES.has(declared)) {
      return declared;
    }

    const parser = new UAParser(userAgent || '');
    const parsedType = parser.getDevice().type;

    if (parsedType) {
      return parsedType.toLowerCase();
    }

    const result = parser.getResult();
    if (result.browser.name || result.os.name || result.cpu.architecture) {
      return 'desktop';
    }

    return 'unknown';
  }

  /**
   * Session.scope used to be populated from an `x-access-scope` request
   * header (GetSessionData) — a header nothing in this codebase ever
   * actually sent, so every session's scope was silently `null` regardless
   * of whether it came from the storefront or the backoffice. Every login
   * call already receives the real answer as `login_scope` (it's what
   * assertUserAllowedForLoginWithScope enforces), so deriving it from that
   * instead of a phantom header is what actually makes the column mean
   * anything — including for filtering the sessions list by scope.
   */
  private toSessionScope(login_scope: 'backoffice' | 'customer'): string {
    return login_scope === 'backoffice'
      ? SESSION_SCOPE.BACKOFFICE
      : SESSION_SCOPE.STOREFRONT;
  }

  /**
   * A device counts as "new" when no other session (active or past) exists
   * for this user with the same device_fingerprint — excluding the session
   * that was just created for the current login, which obviously matches
   * itself. Only called with a non-null fingerprint; the caller
   * (notifyIfNewBackofficeDevice) treats a missing fingerprint as new
   * without going through this lookup at all.
   */
  private async isNewDeviceForUser(
    user_id: number,
    device_fingerprint: string,
    current_session_id: number,
  ): Promise<boolean> {
    const priorSessionCount = await this.sessionRepository.count({
      where: {
        user_id,
        device_fingerprint,
        id: Not(current_session_id),
      },
    });

    return priorSessionCount === 0;
  }

  private async sendNewDeviceLoginAlert(
    user: User,
    session: Session,
  ): Promise<void> {
    const front_env = this.configService.getOrThrow<string>('FRONTEND_URL');
    const sessionsLink = `${front_env}/backoffice/team/sessions`;

    await this.emailQueue.add(
      'new-device-login',
      {
        template: EMAIL_TEMPLATES.newDeviceLogin,
        to: user.email,
        subject: EMAIL_SUBJECTS.newDeviceLogin,
        context: {
          lang: 'fr' as const,
          username: user.full_name,
          deviceType: session.device_type ?? 'inconnu',
          ipAddress: session.ip_address ?? 'inconnue',
          loginAt: new Date().toISOString(),
          sessionsLink,
        },
      },
      { removeOnComplete: true },
    );
  }

  /**
   * Fire-and-forget wrapper around isNewDeviceForUser + the alert email —
   * called after a backoffice login commits. Never throws: a failure here
   * (email queue hiccup, etc.) must not fail the login itself.
   *
   * A missing device_fingerprint is deliberately treated as a new device
   * rather than skipped. The fingerprint is a client-supplied value with no
   * signing/proof-of-possession behind it — a caller that already has valid
   * credentials but bypasses the real frontend (direct API call, script)
   * can simply omit the header. Silently skipping the check on "no
   * fingerprint" would let that caller suppress the alert on every login;
   * alerting instead means the worst case is an extra email for a
   * legitimate admin on a client that genuinely can't supply one (private
   * browsing, storage disabled, a non-browser API client).
   */
  private async notifyIfNewBackofficeDevice(
    user: User,
    session: Session,
    login_scope: 'backoffice' | 'customer',
  ): Promise<void> {
    if (login_scope !== 'backoffice') {
      return;
    }

    if (!this.AppConfigService.getConfig().alert_on_new_device) {
      return;
    }

    try {
      const isNewDevice = session.device_fingerprint
        ? await this.isNewDeviceForUser(
            user.id,
            session.device_fingerprint,
            session.id,
          )
        : true;

      if (isNewDevice) {
        await this.sendNewDeviceLoginAlert(user, session);
      }
    } catch (error) {
      this.logger.warn(
        `Failed to process new-device check for user ${user.id}: ${error instanceof Error ? error.message : error}`,
      );
    }
  }

  /**
   * Records a "S'est connecté" entry in the Journal d'activité for
   * backoffice logins only — customer logins aren't a team/admin action
   * and would just flood the journal.
   */
  private async logBackofficeLogin(
    user: User,
    session: Session,
    login_scope: 'backoffice' | 'customer',
  ): Promise<void> {
    if (login_scope !== 'backoffice') return;

    await this.adminActivityLogService.log({
      actor_id: user.id,
      actor_name: user.full_name,
      actor_email: user.email,
      action: 'login',
      target_type: 'session',
      target_id: session.id,
      target_label: `Session #${session.id}`,
      ip_address: session.ip_address ?? null,
    });
  }

  /**
   * The device details that have no column of their own.
   *
   * `meta_data` rather than new columns: this is descriptive information
   * shown back to the person who signed in, not something queried or
   * joined on, and the shape will grow as clients learn to report more.
   * Null when there is nothing to record, so a browser session does not
   * carry an empty object.
   */
  private resolveSessionMetaData(
    session_data: SessionDto,
  ): Record<string, unknown> | null {
    const device_name = session_data.device_name?.trim();
    return device_name ? { device_name } : null;
  }

  private async assertUserAllowedForLogin(user: User): Promise<void> {
    const now = new Date();

    if (
      user.status === ACCOUNT_STATUS.suspended &&
      user.suspension_ends_at &&
      now > user.suspension_ends_at
    ) {
      await this.usersService.unsuspendUser(user.id);
      user.status = ACCOUNT_STATUS.active;
      user.suspended_at = null;
      user.suspension_ends_at = null;
      user.suspension_reason = null;
    }

    if (user.status === ACCOUNT_STATUS.suspended) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODE.ACCOUNT_SUSPENDED,
        {
          requires_action: AUTH_ACTION.contact_support,
          suspension_ends_at: user.suspension_ends_at?.toISOString() ?? null,
          suspension_reason: user.suspension_reason ?? null,
        },
      );
    }

    if (user.deleted_at || user.status === ACCOUNT_STATUS.soft_deleted) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODE.ACCOUNT_DELETED,
        {
          requires_action: AUTH_ACTION.restore_account,
          deleted_at: user.deleted_at?.toISOString() ?? null,
        },
      );
    }
  }

  /**
   * Refuses a login whose account has no role for the door it came
   * through — a customer signing in at /backoffice, or a staff-only
   * account at the storefront.
   *
   * Loads the roles when the caller did not. `undefined` means "relation
   * not loaded" and `[]` means "genuinely has none", and the two must not
   * be conflated: the OAuth path fetches its user without the relation,
   * so treating undefined as empty would refuse *every* OAuth login —
   * real admins included — instead of only the wrong-scope ones.
   */
  /**
   * The refusal messages for a wrong-scope login.
   *
   * Exported as constants because two other places key off them: the
   * frontend translates them (LOGIN_STATUS_MESSAGES) and the OAuth
   * callback has to recognise this particular failure to send the browser
   * to the right login page. Matching on a hand-typed sentence in three
   * files is how one of them silently stops matching.
   */
  static readonly SCOPE_DENIED_BACKOFFICE =
    'You do not have permission to access the backoffice';
  static readonly SCOPE_DENIED_CUSTOMER =
    'You do not have permission to access the customer portal';

  private async assertUserAllowedForLoginWithScope(
    user: User,
    login_scope: 'backoffice' | 'customer',
  ): Promise<void> {
    const roles =
      user.roles ??
      (
        await this.userRepository.findOne({
          where: { id: user.id },
          relations: ['roles'],
          withDeleted: true,
        })
      )?.roles ??
      [];

    const hasInternalRole = roles.some((role) => role.is_internal === true);
    const hasExternalRole = roles.some((role) => role.is_internal === false);

    if (login_scope === 'backoffice' && !hasInternalRole) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODE.LOGIN_SCOPE_BACKOFFICE_DENIED,
        { requires_action: AUTH_ACTION.contact_support },
      );
    }

    if (login_scope === 'customer' && !hasExternalRole) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODE.LOGIN_SCOPE_CUSTOMER_DENIED,
        { requires_action: AUTH_ACTION.contact_support },
      );
    }
  }

  async validateUser(
    email: string,
    password: string,
    login_scope: 'backoffice' | 'customer' = 'customer',
  ): Promise<any> {
    // Checked before the account lookup so a pre-prod deployment can't be
    // used to probe which e-mails exist — a non-allowlisted address gets
    // the same refusal whether or not it has an account here.
    this.preProdAccessService.assertEmailAllowed(email);

    const user = await this.userRepository
      .createQueryBuilder('user')
      .withDeleted()
      .where('user.email = :email', { email })
      .addSelect('user.password')
      .leftJoinAndSelect('user.roles', 'role')
      .getOne();

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const authenticated = await bcrypt.compare(password, user.password);
    if (!authenticated) {
      throw AppException.badRequest(ERROR_CODE.INVALID_CREDENTIALS);
    }

    await this.assertUserAllowedForLogin(user);

    await this.assertUserAllowedForLoginWithScope(user, login_scope);

    return user;
  }

  async getUserJwt(user_id: number) {
    const user = await this.userRepository.findOne({
      where: { id: user_id },
      relations: ['roles'],
      withDeleted: true,
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async verifyRefreshToken(
    refresh_token: string,
    user_id: number,
    session_id: number,
  ) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    // Set, not acted on, while the transaction below is open — see the
    // finally block for why the revocation cannot run inline.
    let pendingRevocation: string | null = null;

    try {
      const storedToken = await queryRunner.manager.findOne(RefreshToken, {
        where: {
          token: refresh_token,
          user_id,
          session_id,
        },
        lock: { mode: 'pessimistic_write' },
      });

      if (!storedToken) {
        throw AppException.badRequest(ERROR_CODE.REFRESH_TOKEN_INVALID);
      }

      // Already redeemed. Two requests racing on the same cookie (two tabs
      // on the same session, a retried request overlapping a queued one)
      // is expected, not an attack — see REFRESH_TOKEN_REUSE_GRACE_MS's own
      // comment. A redemption past the grace window is a genuine replay of
      // a token that should no longer exist: treat the session as
      // compromised the same way the blocked-by-status branch below does,
      // rather than just refusing this one request.
      if (storedToken.is_revoked) {
        const redeemedAt = storedToken.revoked_at?.getTime() ?? 0;
        const withinGraceWindow =
          Date.now() - redeemedAt <= REFRESH_TOKEN_REUSE_GRACE_MS;

        if (!withinGraceWindow) {
          pendingRevocation = SESSION_REVOC_R.system_cleanup;

          throw new AppException(
            HttpStatus.UNAUTHORIZED,
            ERROR_CODE.REFRESH_TOKEN_REUSED,
          );
        }

        const user = await queryRunner.manager.findOne(User, {
          where: { id: user_id },
          withDeleted: true,
          relations: ['roles'],
        });

        if (!user) {
          throw AppException.badRequest(ERROR_CODE.REFRESH_TOKEN_INVALID);
        }

        await queryRunner.commitTransaction();
        return user;
      }

      const user = await queryRunner.manager.findOne(User, {
        where: { id: user_id },
        withDeleted: true,
        relations: ['roles'],
      });

      if (!user) {
        throw AppException.badRequest(ERROR_CODE.REFRESH_TOKEN_INVALID);
      }

      const blockedByStatus =
        !!user.deleted_at ||
        user.status === ACCOUNT_STATUS.inactive ||
        user.status === ACCOUNT_STATUS.suspended ||
        user.status === ACCOUNT_STATUS.deactivated ||
        user.status === ACCOUNT_STATUS.soft_deleted;

      if (blockedByStatus) {
        pendingRevocation = SESSION_REVOC_R.system_cleanup;

        throw new AppException(
          HttpStatus.UNAUTHORIZED,
          ERROR_CODE.SESSION_REFRESH_NOT_ALLOWED,
        );
      }

      const session = await queryRunner.manager.findOne(Session, {
        where: { id: session_id, user_id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!session || !session.is_active) {
        throw AppException.badRequest(ERROR_CODE.REFRESH_TOKEN_INVALID);
      }

      // `<`, not `>`. The comparison was inverted: `created_at > cutoff`
      // means the session was created *more recently* than the cutoff —
      // i.e. it is still fresh — and that is precisely the case it was
      // rejecting. A session older than the window refreshed happily,
      // while a new one was told it had expired.
      //
      // It stayed hidden because a long access-token TTL means refresh is
      // rarely reached. Shorten it (5 minutes, say) and the first refresh
      // lands well inside the session window, so every session failed to
      // refresh and bounced the user to the login page. The security side
      // was worse than the bug report: sessions past their expiry were the
      // only ones being renewed.
      const sessionExpiresAfter = new Date(
        Date.now() -
          this.AppConfigService.getConfig().session_expiration_minutes *
            60000,
      );

      // Inactivity window: measured from the last refresh, not from the login.
      const lastActivity = session.last_activity_at ?? session.created_at;
      if (lastActivity < sessionExpiresAfter) {
        throw new AppException(
          HttpStatus.UNAUTHORIZED,
          ERROR_CODE.SESSION_EXPIRED,
        );
      }

      await queryRunner.manager.update(
        Session,
        { id: session_id },
        { last_activity_at: new Date() },
      );

      // Marked used rather than deleted: a same-cookie request that lands
      // moments after this one (see the is_revoked branch above) needs the
      // row to still be there to recognise as a grace-window race instead
      // of an unknown/invalid token. Genuinely expired rows are still
      // cleaned up in the ordinary course — see expires_at.
      await queryRunner.manager.update(
        RefreshToken,
        { id: storedToken.id },
        { is_revoked: true, revoked_at: new Date() },
      );

      await queryRunner.commitTransaction();
      return user;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();

      // After the release, never inline above it. The revocation deletes
      // the refresh-token rows this transaction holds a pessimistic_write
      // lock on, and it runs on a different connection — so called inline
      // it waits for a lock its own request is still holding. Postgres
      // cannot report that as a deadlock: the holder is idle in
      // transaction waiting on the client, not waiting on a lock. The
      // request never returns, and a few client retries take the whole
      // connection pool down with it.
      if (pendingRevocation) {
        try {
          await this.revokeSessionOutsideTransaction(
            session_id,
            user_id,
            pendingRevocation,
          );
        } catch (revocationError) {
          // The refusal above is what the caller needs to see; a failed
          // cleanup must not replace it with a different error.
          this.logger.error(
            `Failed to revoke session ${session_id} after refusing a refresh: ${
              revocationError instanceof Error
                ? revocationError.message
                : revocationError
            }`,
          );
        }
      }
    }
  }

  async register(dto: RegisterDto, session_data: SessionDto) {
    // Before any transaction: on a gated pre-prod server an unlisted
    // address must not be able to create an account at all.
    this.preProdAccessService.assertEmailAllowed(dto.email);

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const user = await this.usersService.register(dto, queryRunner);

      const session = this.sessionRepository.create({
        user_id: user.id,
        is_active: true,
        device_fingerprint: session_data.device_fingerprint,
        ip_address: session_data.ip_address,
        user_agent: session_data.user_agent,
        device_type: this.resolveDeviceType(session_data.user_agent, session_data.device_type),
        meta_data: this.resolveSessionMetaData(session_data),
        scope: SESSION_SCOPE.STOREFRONT,
      });

      const savedSession = await queryRunner.manager.save(session);

      const payload: AccessTokenPayload = {
        user_id: user.id,
        session_id: savedSession.id,
        m2fa_authenticated: false,
        m2fa_required: false,
      };
      const {
        access_token,
        refresh_token,
        access_token_expires_at,
        refresh_token_expires_at,
        session_expires_at,
      } = this.generateTokens(payload);

      const createdRefreshToken = this.refreshTokenRepository.create({
        token: refresh_token,
        user_id: user.id,
        expires_at: refresh_token_expires_at,
        session_id: savedSession.id,
      });

      await queryRunner.manager.save(createdRefreshToken);

      const { actions, meta } = await this.nextAction(user, queryRunner);
      await queryRunner.commitTransaction();

      return {
        access_token,
        access_token_expires_at,
        refresh_token,
        refresh_token_expires_at,
        session_id: savedSession.id,
        session_expires_at,
        actions,
        meta,
        me: this.userSanitizer(user),
      };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async registerWithCookies(
    dto: RegisterDto,
    session_data: SessionDto,
    response: Response,
  ) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      const user = await this.usersService.register(dto, queryRunner);
      const session = this.sessionRepository.create({
        user_id: user.id,
        is_active: true,
        device_fingerprint: session_data.device_fingerprint,
        ip_address: session_data.ip_address,
        user_agent: session_data.user_agent,
        device_type: this.resolveDeviceType(session_data.user_agent, session_data.device_type),
        meta_data: this.resolveSessionMetaData(session_data),
        scope: SESSION_SCOPE.STOREFRONT,
      });
      const savedSession = await queryRunner.manager.save(session);
      this.logger.log(
        `Created session ${savedSession.id} for user ${user.id} from scope ${savedSession.scope ?? 'unknown'}`,
      );
      const payload: AccessTokenPayload = {
        user_id: user.id,
        session_id: savedSession.id,
        m2fa_authenticated: false,
        m2fa_required: false,
      };
      const {
        access_token,
        refresh_token,
        access_token_expires_at,
        refresh_token_expires_at,
        session_expires_at,
      } = this.generateTokens(payload);

      const createdRefreshToken = this.refreshTokenRepository.create({
        token: refresh_token,
        user_id: user.id,
        session_id: savedSession.id,
        expires_at: refresh_token_expires_at,
      });
      await queryRunner.manager.save(createdRefreshToken);

      // TODO: email verification

      // Set cookies
      const cookieOptions = this.getCookieOptions();
      response.cookie(authCookieName(), access_token, {
        ...cookieOptions,
        expires: access_token_expires_at,
      });
      response.cookie(refreshCookieName(), refresh_token, {
        ...cookieOptions,
        expires: refresh_token_expires_at,
      });
      response.cookie('session', savedSession.id, {
        ...cookieOptions,
        expires: session_expires_at,
      });

      const { actions, meta } = await this.nextAction(user, queryRunner);
      await queryRunner.commitTransaction();
      return { actions, meta, me: this.userSanitizer(user) };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async loginWithCookies(
    user: User,
    session_data: SessionDto,
    login_scope: 'backoffice' | 'customer' = 'customer',
    response: Response,
  ) {
    // Enforced here, not only in validateUser: that one runs on the
    // password path alone, so an OAuth sign-in reached this method having
    // never been scope-checked. A customer clicking "Google" on the
    // backoffice login page got a real session, was redirected in, and was
    // then bounced back to the login form by the route guard with nothing
    // said — which reads as "login silently failed".
    await this.assertUserAllowedForLoginWithScope(user, login_scope);

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const session = this.sessionRepository.create({
        user_id: user.id,
        is_active: true,
        device_fingerprint: session_data.device_fingerprint,
        ip_address: session_data.ip_address,
        user_agent: session_data.user_agent,
        device_type: this.resolveDeviceType(session_data.user_agent, session_data.device_type),
        meta_data: this.resolveSessionMetaData(session_data),
        scope: this.toSessionScope(login_scope),
      });
      const savedSession = await queryRunner.manager.save(session);
      this.logger.log(
        `Created session ${savedSession.id} for user ${user.id} from scope ${savedSession.scope ?? 'unknown'}`,
      );

      const isM2FAForcedForBackoffice =
        this.AppConfigService.getConfig().backoffice_m2fa_enabled;
      let activate_m2fa = false;

      if (login_scope === 'backoffice' && isM2FAForcedForBackoffice) {
        activate_m2fa = true;
      } else if (login_scope === 'customer' && user.is_m2fa_enabled) {
        activate_m2fa = true;
      }

      const payload: AccessTokenPayload = {
        user_id: user.id,
        session_id: savedSession.id,
        m2fa_authenticated: activate_m2fa ? false : true,
        m2fa_required: activate_m2fa ? true : false,
      };
      const {
        access_token,
        refresh_token,
        access_token_expires_at,
        refresh_token_expires_at,
      } = this.generateTokens(payload);

      const createdRefreshToken = this.refreshTokenRepository.create({
        token: refresh_token,
        user_id: user.id,
        expires_at: refresh_token_expires_at,
        session_id: savedSession.id,
      });

      await queryRunner.manager.save(createdRefreshToken);

      await queryRunner.manager.update(
        User,
        { id: user.id },
        { last_login_at: new Date() },
      );

      // Set cookies
      const cookieOptions = this.getCookieOptions();

      response.cookie(authCookieName(), access_token, {
        ...cookieOptions,
        expires: access_token_expires_at,
      });
      response.cookie(refreshCookieName(), refresh_token, {
        ...cookieOptions,
        expires: refresh_token_expires_at,
      });

      const { actions, meta } = await this.nextAction(user, queryRunner);

      meta.is_m2fa_required = activate_m2fa;

      await queryRunner.commitTransaction();

      await this.notifyIfNewBackofficeDevice(user, savedSession, login_scope);
      await this.logBackofficeLogin(user, savedSession, login_scope);

      return { actions, meta, me: this.userSanitizer(user) };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async logoutWithCookies(user: User, session_id: number, response: Response) {
    // Cleared unconditionally, before the session lookup below can throw —
    // a session that's already gone (revoked from another tab, expired,
    // deleted by an admin) used to leave the browser holding onto
    // authentication/refresh cookies for a session that no longer exists,
    // because the throw a few lines down short-circuited past the
    // clearCookie calls entirely. The client is signed out here either
    // way; only the server-side bookkeeping below can fail.
    const cookieOptions = this.getCookieOptions();
    response.clearCookie(authCookieName(), cookieOptions);
    response.clearCookie(refreshCookieName(), cookieOptions);

    const updatedSession = await this.sessionRepository.update(
      { id: session_id, user_id: user.id, is_active: true },
      {
        is_active: false,
        revoked_at: new Date(),
        revoke_reason: SESSION_REVOC_R.manual_logout,
      },
    );
    if (updatedSession.affected && updatedSession.affected > 0) {
      this.logger.log(`Logged out session ${session_id} for user ${user.id}`);
      await this.refreshTokenRepository.delete({ session_id });
    } else {
      this.logger.warn(
        `No active session ${session_id} found for user ${user.id}`,
      );
      throw new NotFoundException('No active session found to logout');
    }
  }

  async logoutAllSessionsWithCookies(user: User, response: Response) {
    // Cleared unconditionally, before the lookup below can throw — same
    // reasoning as logoutWithCookies just above: the client is signed out
    // here either way, only the server-side bookkeeping can fail.
    const cookieOptions = this.getCookieOptions();
    response.clearCookie(authCookieName(), cookieOptions);
    response.clearCookie(refreshCookieName(), cookieOptions);

    const updatedSessions = await this.sessionRepository.update(
      { user_id: user.id, is_active: true },
      {
        is_active: false,
        revoked_at: new Date(),
        revoke_reason: SESSION_REVOC_R.all_device_logout,
      },
    );
    if (updatedSessions.affected && updatedSessions.affected > 0) {
      this.logger.log(
        `Logged out all sessions for user ${user.id}, total: ${updatedSessions.affected}`,
      );
      await this.refreshTokenRepository.delete({ user_id: user.id });
      // Signing out everywhere silences every device, including the ones
      // that are not here to ask for it themselves.
      await this.pushDeviceService.deactivateAllPushDevicesForUser(user.id);
    } else {
      this.logger.warn(`No active sessions found for user ${user.id}`);
      throw new NotFoundException('No active sessions found to logout');
    }
  }

  async login(
    user: User,
    session_data: SessionDto,
    login_scope: 'backoffice' | 'customer' = 'customer',
  ) {
    // Same scope re-check as loginWithCookies, and for the same reason —
    // see its comment.
    await this.assertUserAllowedForLoginWithScope(user, login_scope);

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const session = this.sessionRepository.create({
        user_id: user.id,
        is_active: true,
        device_fingerprint: session_data.device_fingerprint,
        ip_address: session_data.ip_address,
        user_agent: session_data.user_agent,
        device_type: this.resolveDeviceType(session_data.user_agent, session_data.device_type),
        meta_data: this.resolveSessionMetaData(session_data),
        scope: this.toSessionScope(login_scope),
      });
      const savedSession = await queryRunner.manager.save(session);

      const isM2FAForcedForBackoffice =
        this.AppConfigService.getConfig().backoffice_m2fa_enabled;
      let activate_m2fa = false;

      if (login_scope === 'backoffice' && isM2FAForcedForBackoffice) {
        activate_m2fa = true;
      } else if (login_scope === 'customer' && user.is_m2fa_enabled) {
        activate_m2fa = true;
      }

      const payload: AccessTokenPayload = {
        user_id: user.id,
        session_id: savedSession.id,
        m2fa_authenticated: activate_m2fa ? false : true,
        m2fa_required: activate_m2fa ? true : false,
      };
      const {
        access_token,
        refresh_token,
        access_token_expires_at,
        refresh_token_expires_at,
        session_expires_at,
      } = this.generateTokens(payload);

      const createdRefreshToken = this.refreshTokenRepository.create({
        token: refresh_token,
        user_id: user.id,
        expires_at: refresh_token_expires_at,
        session_id: savedSession.id,
      });

      await queryRunner.manager.update(
        User,
        { id: user.id },
        { last_login_at: new Date() },
      );

      await queryRunner.manager.save(createdRefreshToken);

      const { actions, meta } = await this.nextAction(user, queryRunner);
      meta.is_m2fa_required = activate_m2fa;
      await queryRunner.commitTransaction();

      await this.notifyIfNewBackofficeDevice(user, savedSession, login_scope);
      await this.logBackofficeLogin(user, savedSession, login_scope);

      return {
        access_token,
        access_token_expires_at,
        refresh_token,
        refresh_token_expires_at,
        session_id: savedSession.id,
        session_expires_at,
        actions,
        meta,
        me: this.userSanitizer(user),
      };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  /**
   * Revoke one session without joining the caller's transaction.
   *
   * Both callers revoke and then throw, and the catch on the way out rolls
   * their transaction back — so a revocation written through
   * `queryRunner.manager` was discarded along with it and the session we
   * had just judged compromised stayed live. Writing through the
   * repositories puts it on the default connection, where the rollback
   * cannot reach it.
   */
  private async revokeSessionOutsideTransaction(
    session_id: number,
    user_id: number,
    revoke_reason: string,
  ): Promise<void> {
    await this.sessionRepository.update(
      { id: session_id, user_id, is_active: true },
      { is_active: false, revoked_at: new Date(), revoke_reason },
    );

    await this.refreshTokenRepository.delete({ session_id, user_id });

    // The handset that session was signed in on stops being notified too.
    // Matched on the fingerprint the session already stores, which is the
    // same id the app registers its push token under.
    const session = await this.sessionRepository.findOne({
      where: { id: session_id },
      select: { id: true, device_fingerprint: true },
    });

    await this.pushDeviceService.deactivatePushDevicesForDevice(
      user_id,
      session?.device_fingerprint ?? null,
    );
  }

  async logout(user: User, session_id: number) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const updatedSession = await queryRunner.manager.update(
        Session,
        { id: session_id, user_id: user.id, is_active: true },
        {
          is_active: false,
          revoked_at: new Date(),
          revoke_reason: SESSION_REVOC_R.manual_logout,
        },
      );

      if (updatedSession.affected && updatedSession.affected > 0) {
        this.logger.log(`Logged out session ${session_id} for user ${user.id}`);
        await queryRunner.manager.delete(RefreshToken, { session_id });
        await queryRunner.commitTransaction();
      } else {
        await queryRunner.rollbackTransaction();
        this.logger.warn(
          `No active session ${session_id} found for user ${user.id}`,
        );
        throw new NotFoundException('No active session found to logout');
      }
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async logoutAllSessions(user: User) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const updatedSessions = await queryRunner.manager.update(
        Session,
        { user_id: user.id, is_active: true },
        {
          is_active: false,
          revoked_at: new Date(),
          revoke_reason: SESSION_REVOC_R.all_device_logout,
        },
      );

      if (updatedSessions.affected && updatedSessions.affected > 0) {
        this.logger.log(
          `Logged out all sessions for user ${user.id}, total: ${updatedSessions.affected}`,
        );
        await queryRunner.manager.delete(RefreshToken, { user_id: user.id });
        await queryRunner.commitTransaction();
        await this.pushDeviceService.deactivateAllPushDevicesForUser(user.id);
      } else {
        await queryRunner.rollbackTransaction();
        this.logger.warn(`No active sessions found for user ${user.id}`);
        throw new NotFoundException('No active sessions found to logout');
      }
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async refreshTokenWithCookies(
    user: User,
    session_id: number,
    response: Response,
  ) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // Verify session is still active
      const session = await queryRunner.manager.findOne(Session, {
        where: { id: session_id, user_id: user.id, is_active: true },
      });

      if (!session) {
        throw new NotFoundException('Session not found or is inactive');
      }

      const payload: AccessTokenPayload = {
        user_id: user.id,
        session_id,
        m2fa_authenticated: true,
        m2fa_required: user.is_m2fa_enabled ? true : false,
      };

      const {
        access_token,
        refresh_token,
        access_token_expires_at,
        refresh_token_expires_at,
        session_expires_at,
      } = this.generateTokens(payload);

      const cookieOptions = this.getCookieOptions();

      const refreshTokenEntity = this.refreshTokenRepository.create({
        token: refresh_token,
        user_id: user.id,
        session_id,
        expires_at: refresh_token_expires_at,
      });

      await queryRunner.manager.save(RefreshToken, refreshTokenEntity);

      response.cookie(authCookieName(), access_token, {
        ...cookieOptions,
        expires: access_token_expires_at,
      });
      response.cookie(refreshCookieName(), refresh_token, {
        ...cookieOptions,
        expires: refresh_token_expires_at,
      });

      await queryRunner.commitTransaction();
      return {
        me: this.userSanitizer(user),
      };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      // The session behind these cookies is gone, so the browser should
      // stop sending them.
      if (error instanceof NotFoundException) this.clearAuthCookies(response);
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async refreshToken(user: User, session_id: number) {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // Verify session is still active
      const session = await queryRunner.manager.findOne(Session, {
        where: { id: session_id, user_id: user.id, is_active: true },
      });

      if (!session) {
        throw new NotFoundException('Session not found or is inactive');
      }

      await queryRunner.manager.delete(RefreshToken, {
        user_id: user.id,
        session_id,
      });

      const payload = {
        user_id: user.id,
        session_id,
        m2fa_authenticated: true,
        m2fa_required: user.is_m2fa_enabled ? true : false,
      };

      const {
        access_token,
        refresh_token,
        access_token_expires_at,
        refresh_token_expires_at,
        session_expires_at,
      } = this.generateTokens(payload);

      const refreshTokenEntity = this.refreshTokenRepository.create({
        token: refresh_token,
        user_id: user.id,
        session_id,
        expires_at: refresh_token_expires_at,
      });

      await queryRunner.manager.save(RefreshToken, refreshTokenEntity);
      await queryRunner.commitTransaction();

      return {
        access_token,
        access_token_expires_at,
        refresh_token,
        refresh_token_expires_at,
        session_id,
        session_expires_at,
        me: this.userSanitizer(user),
      };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async changePassword(
    user_id: number,
    old_password: string,
    new_password: string,
    logout_all = false,
  ) {
    const user = await this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.roles', 'roles')
      .where('user.id = :user_id', { user_id })
      .addSelect('user.password')
      .getOne();

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const isSamePassword = await bcrypt.compare(new_password, user.password);
    if (isSamePassword) {
      throw AppException.badRequest(ERROR_CODE.PASSWORD_MUST_DIFFER);
    }

    const authenticated = await bcrypt.compare(old_password, user.password);
    if (!authenticated) {
      throw new AppException(HttpStatus.UNAUTHORIZED, ERROR_CODE.INVALID_CREDENTIALS);
    }

    // Backoffice accounts must additionally satisfy the admin-configured
    // backoffice_password_policy (AppConfig) — checked only after
    // confirming the caller actually knows the current password, so an
    // unauthenticated request can't be used to probe policy requirements.
    if (hasInternalRole(user.roles)) {
      this.AppConfigService.assertBackofficePassword(new_password);
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const hashedPassword = await bcrypt.hash(new_password, SALT_ROUNDS);
      // update, not save(User, user): `user` was loaded with `roles`
      // populated (leftJoinAndSelect above, needed for the backoffice
      // policy check) — save() on an entity with a loaded ManyToMany
      // tries to re-sync user_roles, and re-inserting an association that
      // already exists collides with its own primary key. A targeted
      // update never looks at relations at all.
      await queryRunner.manager.update(User, user.id, {
        password: hashedPassword,
      });

      if (logout_all) {
        await queryRunner.manager.update(
          Session,
          { user_id: user.id, is_active: true },
          {
            is_active: false,
            revoked_at: new Date(),
            revoke_reason: SESSION_REVOC_R.password_change,
          },
        );
        await queryRunner.manager.delete(RefreshToken, { user_id: user.id });
      }

      await queryRunner.commitTransaction();

      if (logout_all) {
        // Everything is signed out, so every device goes quiet too.
        await this.pushDeviceService.deactivateAllPushDevicesForUser(
          user.id,
        );
      }

      if (hasInternalRole(user.roles)) {
        await this.adminActivityLogService.log({
          actor_id: user.id,
          actor_name: user.full_name,
          actor_email: user.email,
          action: 'password_change',
          target_type: 'user',
          target_id: user.id,
          target_label: user.full_name,
        });
      }

      // Send password changed notification email with security tips
      await this.emailQueue.add(
        'password-changed',
        {
          template: EMAIL_TEMPLATES.passwordChanged,
          to: user.email,
          subject: EMAIL_SUBJECTS.passwordChanged,
          context: {
            lang: 'fr' as const,
            username: user.full_name,
            changedAt: new Date().toISOString(),
          },
        },
        { removeOnComplete: true },
      );

      return true;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async changePasswordForced(
    token: string,
    new_password: string,
    actor?: User,
  ) {
    const tokenEntity = await this.tokenRepository.findOne({
      where: { token, type: TOKEN_TYPE.password_forced_reset },
    });

    if (!tokenEntity) {
      throw AppException.badRequest(ERROR_CODE.PASSWORD_RESET_TOKEN_INVALID);
    }

    if (new Date() > tokenEntity.expires_at) {
      await this.tokenRepository.delete({ id: tokenEntity.id });
      throw AppException.badRequest(ERROR_CODE.PASSWORD_RESET_TOKEN_EXPIRED);
    }

    const user = await this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.roles', 'roles')
      .where('user.id = :id', { id: tokenEntity.user_id })
      .addSelect('user.password')
      .withDeleted()
      .getOne();

    if (!user) throw new NotFoundException('User not found');

    if (hasInternalRole(user.roles)) {
      this.AppConfigService.assertBackofficePassword(new_password);
    }

    const isSamePassword = await bcrypt.compare(new_password, user.password);
    if (isSamePassword) {
      throw AppException.badRequest(ERROR_CODE.PASSWORD_MUST_DIFFER);
    }
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      // Same update-not-save reasoning as changePassword above.
      await queryRunner.manager.update(User, user.id, {
        password: await bcrypt.hash(new_password, SALT_ROUNDS),
        password_reset_required: false,
      });

      // Revoke all active sessions
      await queryRunner.manager.update(
        Session,
        { user_id: user.id, is_active: true },
        {
          is_active: false,
          revoked_at: new Date(),
          revoke_reason: SESSION_REVOC_R.password_reset,
        },
      );

      // Delete all refresh tokens for this user
      await queryRunner.manager.delete(RefreshToken, { user_id: user.id });

      // Clean up used token
      await queryRunner.manager.delete(Token, { id: tokenEntity.id });

      await queryRunner.commitTransaction();
      // Every session was just revoked, so no device should still be
      // receiving alerts for this account.
      await this.pushDeviceService.deactivateAllPushDevicesForUser(user.id);

      if (actor) {
        await this.adminActivityLogService.log({
          actor_id: actor.id,
          actor_name: actor.full_name,
          actor_email: actor.email,
          action: 'password_change',
          target_type: 'user',
          target_id: user.id,
          target_label: user.full_name,
          message: 'password_reset_forced',
        });
      }

      return true;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async forgetPasswordByOtp(email: string, requestIp: string) {
    const user = await this.userRepository.findOne({
      where: { email },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }
    const cooldown = await this.assertCooldown(
      `cooldown:reset-password:${user.id}:otp`,
      30,
      'reset_password',
      'otp',
    );
    await this.checkRateLimit(user.id, RL_ACTION.password_reset_request);

    const token_id = crypto.randomUUID();

    const token = `${user.id}:${token_id}:${Date.now()}`;

    const hash = crypto.createHash('sha256').update(token).digest('hex');

    const secret = new OTPAuth.Secret({ size: 20 });

    const appName = this.configService.getOrThrow<string>('APP_NAME');

    const totp = new OTPAuth.TOTP({
      issuer: appName,
      label: user.email,
      algorithm: 'SHA1',
      digits: 6,
      period: TOTP_PERIOD,
      secret: secret,
    });

    // Generate OTP
    const otp = totp.generate();

    const expired_at = new Date(Date.now() + EXPIRED_OTP_EMAIL);

    const otpTokenEntity = this.otpTokenRepository.create({
      user_id: user.id,
      token: hash,
      otp_secret: secret.base32,
      expires_at: expired_at,
      type: OTP_TYPE.reset_password,
    });

    await this.otpTokenRepository.save(otpTokenEntity);

    // Send OTP via email (config auto-injected)
    await this.emailQueue.add(
      'password-reset-otp',
      {
        template: EMAIL_TEMPLATES.passwordResetOTP,
        to: user.email,
        subject: EMAIL_SUBJECTS.passwordResetOTP,
        context: {
          lang: 'fr' as const,
          username: user.full_name,
          otpCode: otp,
          expiryTime: expired_at,
        },
      },
      { removeOnComplete: true },
    );

    return this.buildSendActionResponse({
      message: 'Password reset code sent to your email.',
      action: 'reset_password',
      delivery_mode: 'otp',
      token,
      expires_at: expired_at,
      cooldown_seconds: cooldown.cooldown_seconds,
    });
  }

  async resetPasswordByOtp(
    token: string,
    otp_code: string,
    new_password: string,
  ) {
    const hash_token = crypto.createHash('sha256').update(token).digest('hex');

    const otpTokenEntity = await this.otpTokenRepository.findOne({
      where: {
        token: hash_token,
        type: OTP_TYPE.reset_password,
      },
    });

    if (!otpTokenEntity) {
      throw AppException.badRequest(ERROR_CODE.PASSWORD_RESET_TOKEN_INVALID);
    }

    // Check if token has expired
    if (new Date() > otpTokenEntity.expires_at) {
      this.logger.warn(`Password reset OTP token expired`);
      await this.otpTokenRepository.delete({ id: otpTokenEntity.id });
      throw AppException.badRequest(ERROR_CODE.PASSWORD_RESET_OTP_EXPIRED);
    }

    const user = await this.userRepository.findOne({
      where: { id: otpTokenEntity.user_id },
      relations: ['roles'],
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const appName = this.configService.getOrThrow<string>('APP_NAME');
    const totp = new OTPAuth.TOTP({
      issuer: appName,
      label: user.email,
      secret: OTPAuth.Secret.fromBase32(otpTokenEntity.otp_secret),
      digits: 6,
      algorithm: 'SHA1',
      period: TOTP_PERIOD,
    });

    const delta = totp.validate({
      token: otp_code,
      window: TOTP_WINDOW,
    });

    if (delta === null) {
      throw AppException.badRequest(ERROR_CODE.PASSWORD_RESET_OTP_INVALID);
    }

    if (hasInternalRole(user.roles)) {
      this.AppConfigService.assertBackofficePassword(new_password);
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const userWithPassword = await queryRunner.manager
        .getRepository(User)
        .createQueryBuilder('user')
        .where('user.id = :user_id', { user_id: user.id })
        .addSelect('user.password')
        .getOne();

      if (!userWithPassword) {
        throw new NotFoundException('User not found');
      }

      const isSamePassword = await bcrypt.compare(
        new_password,
        userWithPassword.password,
      );

      if (isSamePassword) {
        throw AppException.badRequest(ERROR_CODE.PASSWORD_MUST_DIFFER);
      }

      // update, not save(User, user): `user` was loaded with `roles`
      // populated (relations: ['roles'] above, needed for the backoffice
      // policy check) — save() on an entity with a loaded ManyToMany
      // tries to re-sync user_roles, and re-inserting an association that
      // already exists collides with its own primary key. A targeted
      // update never looks at relations at all.
      await queryRunner.manager.update(User, user.id, {
        password: await bcrypt.hash(new_password, SALT_ROUNDS),
        password_reset_required: false,
      });

      // Revoke all active sessions
      await queryRunner.manager.update(
        Session,
        { user_id: user.id, is_active: true },
        {
          is_active: false,
          revoked_at: new Date(),
          revoke_reason: SESSION_REVOC_R.password_reset,
        },
      );

      // Delete all refresh tokens for this user
      await queryRunner.manager.delete(RefreshToken, { user_id: user.id });

      // Clean up used OTP token
      await queryRunner.manager.delete(OtpToken, {
        id: otpTokenEntity.id,
        type: OTP_TYPE.reset_password,
      });

      await queryRunner.commitTransaction();
      await this.pushDeviceService.deactivateAllPushDevicesForUser(user.id);

      // email notification about password reset
      await this.emailQueue.add(
        'password-changed',
        {
          template: EMAIL_TEMPLATES.passwordChanged,
          to: user.email,
          subject: EMAIL_SUBJECTS.passwordChanged,
          context: {
            lang: 'fr' as const,
            username: user.full_name,

            changedAt: new Date().toISOString(),
          },
        },
        { removeOnComplete: true },
      );
      // resetPasswordByOtp success
      await this.resetCooldown(`cooldown:reset-password:${user.id}:otp`);
      return {
        message: 'Password reset successful',
      };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async forgetPasswordByLink(email: string, requestIp: string) {
    const user = await this.userRepository.findOne({
      where: { email },
      relations: ['roles'],
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const cooldown = await this.assertCooldown(
      `cooldown:reset-password:${user.id}:link`,
      30,
      'reset_password',
      'link',
    );

    await this.checkRateLimit(user.id, RL_ACTION.password_reset_request);

    const uuidv4 = crypto.randomUUID();

    const token_combined = `${user.id}:${uuidv4}:${Date.now()}`;

    const expired_at = new Date(Date.now() + EXPIRED_RESET_PASSWORD);

    const tokenEntity = this.tokenRepository.create({
      user_id: user.id,
      token: token_combined,
      type: TOKEN_TYPE.password_reset,
      expires_at: expired_at,
    });

    await this.tokenRepository.delete({
      user_id: user.id,
      type: TOKEN_TYPE.password_reset,
    });

    await this.tokenRepository.save(tokenEntity);

    // Send magic link email for password reset (config auto-injected)
    const front_env = this.configService.getOrThrow<string>('FRONTEND_URL');
    const scope = hasInternalRole(user.roles) ? 'backoffice' : 'user';
    const resetLink = `${front_env}/auth/callback?token=${token_combined}&type=${TOKEN_TYPE.password_reset}&scope=${scope}`;

    await this.emailQueue.add(
      'password-reset',
      {
        template: EMAIL_TEMPLATES.passwordReset,
        to: user.email,
        subject: EMAIL_SUBJECTS.passwordReset,
        context: {
          lang: 'fr' as const,
          username: user.full_name,
          resetLink,
          expiryTime: expired_at,
        },
      },
      { removeOnComplete: true },
    );

    return this.buildSendActionResponse({
      message: 'Password reset link sent to your email.',
      action: 'reset_password',
      delivery_mode: 'link',
      expires_at: expired_at,
      cooldown_seconds: cooldown.cooldown_seconds,
    });
  }

  async resetPasswordByLink(token: string, new_password: string) {
    const tokenEntity = await this.tokenRepository.findOne({
      where: {
        token: token,
        type: TOKEN_TYPE.password_reset,
      },
    });

    if (!tokenEntity) {
      throw AppException.badRequest(ERROR_CODE.PASSWORD_RESET_TOKEN_INVALID);
    }

    // Check if token has expired
    if (new Date() > tokenEntity.expires_at) {
      this.logger.warn(
        `Password reset token expired for user ${tokenEntity.user_id}`,
      );
      await this.tokenRepository.delete({ id: tokenEntity.id });
      throw AppException.badRequest(ERROR_CODE.PASSWORD_RESET_TOKEN_EXPIRED);
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const user = await queryRunner.manager.findOne(User, {
        where: { id: tokenEntity.user_id },
        select: ['id', 'email', 'password', 'password_reset_required'],
        relations: ['roles'],
      });

      if (!user) {
        throw new NotFoundException('User not found');
      }

      if (hasInternalRole(user.roles)) {
        this.AppConfigService.assertBackofficePassword(new_password);
      }

      const isSamePassword = await bcrypt.compare(new_password, user.password);
      if (isSamePassword) {
        throw AppException.badRequest(ERROR_CODE.PASSWORD_MUST_DIFFER);
      }

      // A plain update() instead of save(user) — user was loaded with
      // relations: ['roles'] (needed for hasInternalRole above), and
      // save() on an entity carrying a loaded ManyToMany relation always
      // re-syncs the join table against it, which fails with a duplicate
      // key on the existing user_roles rows. update() only touches the
      // columns given here, no relation involved.
      await queryRunner.manager.update(
        User,
        { id: user.id },
        {
          password: await bcrypt.hash(new_password, SALT_ROUNDS),
          password_reset_required: false,
        },
      );

      // revoke all sessions and tokens
      await queryRunner.manager.update(
        Session,
        { user_id: user.id, is_active: true },
        {
          is_active: false,
          revoked_at: new Date(),
          revoke_reason: SESSION_REVOC_R.password_reset,
        },
      );

      await queryRunner.manager.delete(RefreshToken, { user_id: user.id });

      await queryRunner.manager.delete(Token, {
        id: tokenEntity.id,
        type: TOKEN_TYPE.password_reset,
      });

      await queryRunner.commitTransaction();
      await this.pushDeviceService.deactivateAllPushDevicesForUser(user.id);
      // send email notification about password reset
      await this.emailQueue.add(
        'password-changed',
        {
          template: EMAIL_TEMPLATES.passwordChanged,
          to: user.email,
          subject: EMAIL_SUBJECTS.passwordChanged,
          context: {
            lang: 'fr' as const,
            username: user.full_name,
            changedAt: new Date().toISOString(),
          },
        },
        { removeOnComplete: true },
      );
      await this.resetCooldown(`cooldown:reset-password:${user.id}:link`);
      return {
        message: 'Password reset successful',
      };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      this.logger.error('Error resetting password', error);
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  // Consumes the account_invitation token created by
  // UsersService.inviteBackoffice (and, symmetrically, InviteUser for
  // storefront accounts) — the anonymous, public counterpart to admin-only
  // POST /users/invite/*. Mirrors resetPasswordByLink's token-validation
  // shape: same raw (unhashed) token lookup, same expiry check.
  async acceptInvitation(token: string, new_password: string) {
    const tokenEntity = await this.tokenRepository.findOne({
      where: {
        token,
        type: TOKEN_TYPE.account_invitation,
      },
    });

    if (!tokenEntity) {
      throw AppException.badRequest(ERROR_CODE.INVITATION_LINK_INVALID);
    }

    if (new Date() > tokenEntity.expires_at) {
      this.logger.warn(
        `Invitation token expired for user ${tokenEntity.user_id}`,
      );
      await this.tokenRepository.delete({ id: tokenEntity.id });
      throw AppException.badRequest(ERROR_CODE.INVITATION_LINK_EXPIRED);
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const user = await queryRunner.manager.findOne(User, {
        where: { id: tokenEntity.user_id },
        select: ['id', 'email', 'password', 'is_verified'],
        relations: ['roles'],
      });

      if (!user) {
        throw new NotFoundException('User not found');
      }

      // No is_verified-based "already used" guard here — there used to be
      // one, but is_verified doubles as a signal the store's
      // require_email_confirmation setting also drives elsewhere
      // (createUser, self-registration), and those are two different
      // questions. With that setting off, every invited account looked
      // "already verified" — and therefore already used — before the
      // invite had ever been opened, rejecting the invitee's first real
      // attempt. The token's own existence is already sufficient proof:
      // a successful accept deletes it in this same transaction below, so
      // a genuine replay fails at the lookup above ("Invalid or expired
      // invitation link") without a second, conflicting signal.
      if (hasInternalRole(user.roles)) {
        this.AppConfigService.assertBackofficePassword(new_password);
      }

      // update(), not save(user) — user was loaded with relations: ['roles']
      // (needed for hasInternalRole above), and save() on an entity
      // carrying a loaded ManyToMany relation always re-syncs the join
      // table against it, which fails with a duplicate key on the
      // existing user_roles rows since nothing about the roles changed.
      await queryRunner.manager.update(
        User,
        { id: user.id },
        {
          password: await bcrypt.hash(new_password, SALT_ROUNDS),
          is_verified: true,
        },
      );

      await queryRunner.manager.delete(Token, {
        id: tokenEntity.id,
        type: TOKEN_TYPE.account_invitation,
      });

      await queryRunner.commitTransaction();

      return {
        message: 'Account activated successfully',
      };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      this.logger.error('Error accepting invitation', error);
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async sendVerificationEmailByLink(email: string) {
    const user = await this.userRepository.findOne({
      where: { email },
      relations: ['roles'],
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.is_verified) {
      throw AppException.badRequest(ERROR_CODE.EMAIL_ALREADY_VERIFIED);
    }

    const cooldown = await this.assertCooldown(
      `cooldown:verify-email:${user.id}:link`,
      // Was 30 — half of the OTP variant's own base (see the :otp cooldown
      // below) for the same "resend the verification email" action. Lined
      // up at 60 so both delivery methods cost the same wait.
      60,
      'verify_email',
      'link',
    );
    await this.checkRateLimit(user.id, RL_ACTION.confirm_email_request);

    const uuidv4 = crypto.randomUUID();
    const token_combined = `${user.id}:${uuidv4}:${Date.now()}`;
    const hash = crypto
      .createHash('sha256')
      .update(token_combined)
      .digest('hex');

    const expired_at = new Date(Date.now() + EXPIRED_CONFIRM_EMAIL);

    const tokenEntity = this.tokenRepository.create({
      user_id: user.id,
      token: hash,
      type: TOKEN_TYPE.email_verification,
      expires_at: expired_at,
    });

    // Clean up any existing OTP tokens for this user
    await this.otpTokenRepository.delete({
      user_id: user.id,
      type: OTP_TYPE.email_verification,
    });

    await this.tokenRepository.save(tokenEntity);

    // Send verification email (config auto-injected)
    const front_env = this.configService.getOrThrow<string>('FRONTEND_URL');
    const scope = hasInternalRole(user.roles) ? 'backoffice' : 'user';
    const verifyLink = `${front_env}/auth/callback?token=${token_combined}&type=${TOKEN_TYPE.email_verification}&scope=${scope}`;

    await this.emailQueue.add(
      'verification',
      {
        template: EMAIL_TEMPLATES.verification,
        to: user.email,
        subject: EMAIL_SUBJECTS.verification,
        context: {
          lang: 'fr' as const,
          username: user.full_name,
          verificationLink: verifyLink,
          expiryTime: expired_at,
        },
      },
      { removeOnComplete: true },
    );

    return this.buildSendActionResponse({
      message: 'Verification link sent to your email.',
      action: 'verify_email',
      delivery_mode: 'link',
      expires_at: expired_at,
      cooldown_seconds: cooldown.cooldown_seconds,
    });
  }

  async sendVerificationEmailByOtp(email: string) {
    const user = await this.userRepository.findOne({
      where: { email },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.is_verified) {
      throw AppException.badRequest(ERROR_CODE.EMAIL_ALREADY_VERIFIED);
    }

    const cooldown = await this.assertCooldown(
      `cooldown:verify-email:${user.id}:otp`,
      60,
      'verify_email',
      'otp',
    );
    await this.checkRateLimit(user.id, RL_ACTION.confirm_email_request);

    const token_id = crypto.randomUUID();

    const token = `${user.id}:${token_id}:${Date.now()}`;
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    const secret = new OTPAuth.Secret({ size: 20 });

    const appName = this.configService.getOrThrow<string>('APP_NAME');

    const totp = new OTPAuth.TOTP({
      label: user.email,
      issuer: appName,
      algorithm: 'SHA1',
      digits: 6,
      period: TOTP_PERIOD,
      secret: secret,
    });

    const expires_at = new Date(Date.now() + EXPIRED_OTP_EMAIL);
    // Generate OTP
    const otp = totp.generate();
    const otpTokenEntity = this.otpTokenRepository.create({
      user_id: user.id,
      token: hash,
      type: OTP_TYPE.email_verification,
      otp_secret: secret.base32,
      expires_at: expires_at,
    });

    // Clean up any existing OTP tokens for this user
    await this.otpTokenRepository.delete({
      user_id: user.id,
      type: OTP_TYPE.email_verification,
    });

    await this.otpTokenRepository.save(otpTokenEntity);

    this.logger.log(
      `Email verification OTP generated for token ${token} , OTP: ${otp}`,
    );

    // Send OTP via email (config auto-injected)
    await this.emailQueue.add(
      'verification-otp',
      {
        template: EMAIL_TEMPLATES.verificationOTP,
        to: user.email,
        subject: EMAIL_SUBJECTS.verificationOTP,
        context: {
          lang: 'fr' as const,
          username: user.full_name,
          otpCode: otp,
          expiryTime: expires_at,
        },
      },
      { removeOnComplete: true },
    );

    return this.buildSendActionResponse({
      message: 'Verification code sent to your email.',
      action: 'verify_email',
      delivery_mode: 'otp',
      token,
      expires_at: expires_at,
      cooldown_seconds: cooldown.cooldown_seconds,
    });
  }

  async confirmEmailByLink(token: string) {
    const hash_token = crypto.createHash('sha256').update(token).digest('hex');

    const tokenEntity = await this.tokenRepository.findOne({
      where: {
        token: hash_token,
        type: TOKEN_TYPE.email_verification,
      },
    });
    if (!tokenEntity) {
      throw AppException.badRequest(ERROR_CODE.EMAIL_VERIFICATION_TOKEN_INVALID);
    }
    const user = await this.userRepository.findOne({
      where: { id: tokenEntity.user_id },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.is_verified) {
      throw AppException.badRequest(ERROR_CODE.EMAIL_ALREADY_VERIFIED);
    }

    user.is_verified = true;
    await this.userRepository.save(user);

    await this.tokenRepository.delete({
      user_id: user.id,
      type: TOKEN_TYPE.email_verification,
    });

    await this.resetCooldown(`cooldown:verify-email:${user.id}:link`);
    return { message: 'Email successfully verified' };
  }

  async confirmEmailByOtp(token: string, otp_code: string) {
    const hash_token = crypto.createHash('sha256').update(token).digest('hex');

    const otpTokenEntity = await this.otpTokenRepository.findOne({
      where: {
        token: hash_token,
        type: OTP_TYPE.email_verification,
      },
    });

    if (!otpTokenEntity) {
      throw AppException.badRequest(ERROR_CODE.EMAIL_VERIFICATION_TOKEN_INVALID);
    }

    const user = await this.userRepository.findOne({
      where: { id: otpTokenEntity.user_id },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.is_verified) {
      throw AppException.badRequest(ERROR_CODE.EMAIL_ALREADY_VERIFIED);
    }

    // Check if token has expired
    if (new Date() > otpTokenEntity.expires_at) {
      this.logger.warn(
        `Email verification OTP token expired for user ${otpTokenEntity.user_id}`,
      );
      await this.otpTokenRepository.delete({ id: otpTokenEntity.id });
      throw AppException.badRequest(
        ERROR_CODE.EMAIL_VERIFICATION_OTP_EXPIRED,
      );
    }

    const appName = this.configService.getOrThrow<string>('APP_NAME');
    const totp = new OTPAuth.TOTP({
      issuer: appName,
      label: user.email,
      secret: OTPAuth.Secret.fromBase32(otpTokenEntity.otp_secret),
      digits: 6,
      algorithm: 'SHA1',
      period: TOTP_PERIOD,
    });

    const delta = totp.validate({
      token: otp_code,
      window: TOTP_WINDOW,
    });
    if (delta === null) {
      throw AppException.badRequest(
        ERROR_CODE.EMAIL_VERIFICATION_OTP_INVALID,
      );
    }

    user.is_verified = true;
    await this.userRepository.save(user);
    await this.otpTokenRepository.delete({
      user_id: user.id,
      type: OTP_TYPE.email_verification,
    });
    await this.resetCooldown(`cooldown:verify-email:${user.id}:otp`);
    return { message: 'Email successfully verified' };
  }

  async sendChangeEmailRequest(
    user_id: number,
    new_email: string,
    password: string,
  ) {
    const user = await this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.roles', 'roles')
      .where('user.id = :user_id', { user_id })
      .addSelect('user.password')
      .getOne();

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.email === new_email) {
      throw AppException.badRequest(ERROR_CODE.EMAIL_CHANGE_SAME_ADDRESS);
    }

    const existingUser = await this.userRepository.findOne({
      where: { email: new_email },
    });

    if (existingUser) {
      throw AppException.badRequest(ERROR_CODE.EMAIL_ALREADY_IN_USE);
    }

    const authenticated = await bcrypt.compare(password, user.password);
    if (!authenticated) {
      throw new AppException(HttpStatus.UNAUTHORIZED, ERROR_CODE.INVALID_CREDENTIALS);
    }

    const cooldown = await this.assertCooldown(
      `cooldown:change-email:${user.id}:link`,
      30,
      'change_email',
      'link',
    );
    await this.checkRateLimit(user.id, RL_ACTION.change_email_request);

    const uuidv4 = crypto.randomUUID();

    const token_combined = `${user.id}:${new_email}:${uuidv4}:${Date.now()}`;

    const hash = crypto
      .createHash('sha256')
      .update(token_combined)
      .digest('hex');

    const expired_at = new Date(Date.now() + EXPIRED_CHANGE_EMAIL);

    const tokenEntity = this.tokenRepository.create({
      user_id: user.id,
      token: hash,
      type: TOKEN_TYPE.change_email,
      expires_at: expired_at,
    });

    await this.tokenRepository.save(tokenEntity);

    // Send change email verification (config auto-injected)
    const front_env = this.configService.getOrThrow<string>('FRONTEND_URL');
    const changeEmailScope = hasInternalRole(user.roles)
      ? 'backoffice'
      : 'user';
    const changeEmailLink = `${front_env}/auth/callback?token=${token_combined}&type=${TOKEN_TYPE.change_email}&scope=${changeEmailScope}`;

    await this.emailQueue.add(
      'change-email',
      {
        template: EMAIL_TEMPLATES.changeEmail,
        to: new_email,
        subject: EMAIL_SUBJECTS.changeEmail,
        context: {
          lang: 'fr' as const,
          username: user.full_name,
          firstName: user.full_name || 'User',
          newEmail: new_email,
          confirmationLink: changeEmailLink,
          expiryTime: expired_at,
        },
      },
      { removeOnComplete: true },
    );

    return this.buildSendActionResponse({
      message: 'Email change confirmation link sent to your new email.',
      action: 'change_email',
      delivery_mode: 'link',
      expires_at: new Date(Date.now() + EXPIRED_CHANGE_EMAIL),
      cooldown_seconds: cooldown.cooldown_seconds,
    });
  }

  async changeEmail(token: string) {
    const hash_token = crypto.createHash('sha256').update(token).digest('hex');

    const tokenEntity = await this.tokenRepository.findOne({
      where: {
        token: hash_token,
        type: TOKEN_TYPE.change_email,
      },
    });

    if (!tokenEntity) {
      throw AppException.badRequest(ERROR_CODE.EMAIL_VERIFICATION_TOKEN_INVALID);
    }

    const new_email_part = token.split(':')[1];

    const user = await this.userRepository.findOne({
      where: { id: tokenEntity.user_id },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    const old_email = user.email;
    try {
      user.email = new_email_part;
      await queryRunner.manager.save(User, user);

      //TODO: add to log email change history

      await queryRunner.manager.delete(Token, {
        id: tokenEntity.id,
        type: TOKEN_TYPE.change_email,
      });

      // invalidate all sessions and tokens after email change
      await queryRunner.manager.update(
        Session,
        { user_id: user.id, is_active: true },
        {
          is_active: false,
          revoked_at: new Date(),
          revoke_reason: SESSION_REVOC_R.email_change,
        },
      );

      await queryRunner.manager.delete(RefreshToken, {
        user_id: user.id,
      });

      await queryRunner.manager.delete(Token, {
        user_id: user.id,
      });

      await queryRunner.manager.delete(OtpToken, {
        user_id: user.id,
      });

      await queryRunner.commitTransaction();
      await this.pushDeviceService.deactivateAllPushDevicesForUser(user.id);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }

    // Send both email notifications using bulk
    await this.emailQueue.addBulk([
      {
        name: 'email-changed',
        data: {
          template: EMAIL_TEMPLATES.emailChanged,
          to: old_email,
          subject: EMAIL_SUBJECTS.emailChanged,
          context: {
            lang: 'fr' as const,
            username: user.full_name,
            firstName: user.full_name || 'User',
            previousEmail: old_email,
            newEmail: new_email_part,
            changeDate: new Date().toLocaleDateString(),
            accountSettingsLink: `${this.configService.getOrThrow<string>('FRONTEND_URL')}/settings`,
          },
        },
        opts: { removeOnComplete: true },
      },
      {
        name: 'email-changed',
        data: {
          template: EMAIL_TEMPLATES.emailChanged,
          to: user.email,
          subject: EMAIL_SUBJECTS.emailChanged,
          context: {
            lang: 'fr' as const,
            username: user.full_name,
            firstName: user.full_name || 'User',
            previousEmail: old_email,
            newEmail: user.email,
            changeDate: new Date().toLocaleDateString(),
            accountSettingsLink: `${this.configService.getOrThrow<string>('FRONTEND_URL')}/settings`,
          },
        },
        opts: { removeOnComplete: true },
      },
    ]);
    await this.resetCooldown(`cooldown:change-email:${user.id}:link`);
    return { message: 'Email successfully changed' };
  }

  async setAuthenticationMethod(
    user_id: number,
    method: M2FAMethod,
    password: string,
  ) {
    const user = await this.userRepository
      .createQueryBuilder('user')
      .where('user.id = :user_id', { user_id })
      .addSelect('user.password')
      .getOne();

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const authenticated = await bcrypt.compare(password, user.password);
    if (!authenticated) {
      throw new AppException(HttpStatus.UNAUTHORIZED, ERROR_CODE.INVALID_CREDENTIALS);
    }

    if (user.is_m2fa_enabled === false) {
      throw AppException.badRequest(ERROR_CODE.TWO_FACTOR_NOT_ENABLED);
    }

    if (method === M2FA_METHOD.email_otp) {
      return { message: 'Email OTP  already enabled' };
    }

    if (method === M2FA_METHOD.totp) {
      const queryRunner = this.dataSource.createQueryRunner();
      await queryRunner.connect();
      await queryRunner.startTransaction();

      try {
        const secret = speakeasy.generateSecret();

        let m2fa = await queryRunner.manager.findOne(M2FA, {
          where: { user_id: user.id },
          lock: { mode: 'pessimistic_write' },
        });

        if (!m2fa) {
          m2fa = queryRunner.manager.create(M2FA, {
            user_id: user.id,
            totp_secret: secret.base32,
          });
        } else {
          m2fa.totp_secret = secret.base32;
        }

        const appName = this.configService.getOrThrow<string>('APP_NAME');

        await queryRunner.manager.save(M2FA, m2fa);

        await queryRunner.commitTransaction();

        const url = speakeasy.otpauthURL({
          secret: secret.base32,
          label: `${appName}:${user.email}`,
          issuer: appName,
          encoding: 'base32',
        });

        const qr_code = await QRCode.toDataURL(url);
        return {
          method: M2FA_METHOD.totp,
          qr_code,
          secret: secret.base32,
        };
      } catch (error) {
        await queryRunner.rollbackTransaction();
        throw error;
      } finally {
        await queryRunner.release();
      }
    }

    throw AppException.badRequest(ERROR_CODE.TWO_FACTOR_METHOD_UNSUPPORTED);
  }

  async enableM2FA(
    user_id: number,
    session_id: number,
    res: Response,
    auth_type: string,
  ) {
    const user = await this.userRepository.findOne({ where: { id: user_id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.is_m2fa_enabled === true) {
      throw AppException.badRequest(ERROR_CODE.TWO_FACTOR_ALREADY_ENABLED);
    }

    await this.userRepository.update(user_id, { is_m2fa_enabled: true });

    const { access_token, access_token_expires_at } = this.generateAccessToken({
      user_id: user.id,
      session_id: session_id,
      m2fa_authenticated: true,
      m2fa_required: true,
    });

    if (auth_type === 'cookie') {
      const cookieOptions = this.getCookieOptions();

      res.cookie(authCookieName(), access_token, {
        ...cookieOptions,
        expires: access_token_expires_at,
      });
    } else {
      return {
        access_token,
        access_token_expires_at,
      };
    }
  }

  async disableM2FA(
    user_id: number,
    session_id: number,
    res: Response,
    auth_type: string,
    password: string,
  ) {
    const user = await this.userRepository
      .createQueryBuilder('user')
      .where('user.id = :user_id', { user_id })
      .addSelect('user.password')
      .getOne();

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const authenticated = await bcrypt.compare(password, user.password);
    if (!authenticated) {
      throw new AppException(HttpStatus.UNAUTHORIZED, ERROR_CODE.INVALID_CREDENTIALS);
    }

    if (user.is_m2fa_enabled === false) {
      throw AppException.badRequest(ERROR_CODE.TWO_FACTOR_ALREADY_DISABLED);
    }
    await this.userRepository.update(user_id, { is_m2fa_enabled: false });

    const { access_token, access_token_expires_at } = this.generateAccessToken({
      user_id: user.id,
      session_id: session_id,
      m2fa_authenticated: true,
      m2fa_required: false,
    });

    if (auth_type === 'cookie') {
      const cookieOptions = this.getCookieOptions();

      res.cookie(authCookieName(), access_token, {
        ...cookieOptions,
        expires: access_token_expires_at,
      });
    } else {
      return {
        access_token,
        access_token_expires_at,
      };
    }
  }

  async sendM2FAOtp(user_id: number, requestIp: string) {
    const user = await this.userRepository.findOne({ where: { id: user_id } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const cooldown = await this.assertCooldown(
      `cooldown:m2fa-otp:${user.id}:otp`,
      30,
      'm2fa_otp',
      'otp',
    );
    const token_id = crypto.randomUUID();
    const token = `${user.id}:${token_id}:${Date.now()}`;
    const secret = new OTPAuth.Secret({ size: 20 });

    const appName = this.configService.getOrThrow<string>('APP_NAME');

    const totp = new OTPAuth.TOTP({
      issuer: appName || 'YourApp',
      label: user.email,
      algorithm: 'SHA1',
      digits: 6,
      period: TOTP_PERIOD,
      secret: secret,
    });

    // Generate OTP
    const otp = totp.generate();

    const otpData = JSON.stringify({
      secret: secret.base32,
      attempts: 0,
      created_at: Date.now(),
      email: user.email,
    });

    const expired_at = new Date(Date.now() + EXPIRED_OTP_EMAIL);

    await this.redisClient.setex(
      `2fa-otp:${token}`,
      EXPIRED_OTP_EMAIL / 1000,
      otpData,
    );

    // Send OTP via email (config auto-injected)
    await this.emailQueue.add(
      'm2fa-otp',
      {
        template: EMAIL_TEMPLATES.m2faOTP,
        to: user.email,
        subject: EMAIL_SUBJECTS.m2faOTP,
        context: {
          lang: 'fr' as const,
          username: user.full_name,
          firstName: user.full_name || 'User',

          otp: otp,
          expiryTime: expired_at,
        },
      },
      { removeOnComplete: true },
    );

    return this.buildSendActionResponse({
      message: 'Two-factor authentication code sent to your email.',
      action: 'm2fa_otp',
      delivery_mode: 'otp',
      token,
      expires_at: expired_at,
      cooldown_seconds: cooldown.cooldown_seconds,
    });
  }

  async verifyM2FAOtp(
    user_id: number,
    otp_code: string,
    token: string,
    session_id: number,
    res: Response,
    auth_type: string,
  ) {
    const user = await this.userRepository.findOne({ where: { id: user_id } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const key = `2fa-otp:${token}`;
    const otpDataStr = await this.redisClient.get(key);

    if (!otpDataStr) {
      throw AppException.badRequest(ERROR_CODE.TWO_FACTOR_OTP_EXPIRED);
    }

    const otpData = JSON.parse(otpDataStr);

    if (otpData.attempts >= 4) {
      await this.redisClient.del(key);
      throw new AppException(HttpStatus.UNAUTHORIZED, ERROR_CODE.TWO_FACTOR_TOO_MANY_ATTEMPTS);
    }

    const totp = new OTPAuth.TOTP({
      issuer: this.configService.getOrThrow<string>('APP_NAME') || 'YourApp',
      label: otpData.email,
      algorithm: 'SHA1',
      digits: 6,
      period: TOTP_PERIOD,
      secret: OTPAuth.Secret.fromBase32(otpData.secret),
    });

    const delta = totp.validate({
      token: otp_code,
      window: TOTP_WINDOW,
    });

    if (delta === null) {
      otpData.attempts += 1;
      const ttl = await this.redisClient.ttl(key);
      await this.redisClient.setex(
        key,
        ttl > 0 ? ttl : 60,
        JSON.stringify(otpData),
      );

      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODE.TWO_FACTOR_OTP_INVALID,
        { remaining: 4 - otpData.attempts },
      );
    }
    await this.redisClient.del(key);

    const {
      access_token,
      access_token_expires_at,
      refresh_token,
      refresh_token_expires_at,
    } = this.generateTokens({
      user_id: user.id,
      session_id,
      m2fa_authenticated: true,
      m2fa_required: true,
    });
    await this.resetCooldown(`cooldown:m2fa-otp:${user.id}:otp`);
    if (auth_type === 'cookie') {
      const cookieOptions = this.getCookieOptions();
      res.cookie(authCookieName(), access_token, {
        ...cookieOptions,
        expires: access_token_expires_at,
      });

      res.cookie(refreshCookieName(), refresh_token, {
        ...cookieOptions,
        expires: refresh_token_expires_at,
      });
    } else {
      return {
        access_token,
        access_token_expires_at,
        refresh_token,
        refresh_token_expires_at,
      };
    }
  }

  async verifyM2FAAuthenticator(
    user_id: number,
    otp_code: string,
    session_id: number,
    res: Response,
    auth_type: string,
  ) {
    const m2fa = await this.m2faRepository.findOne({
      where: { user_id },
      select: ['totp_secret'],
    });

    if (!m2fa || !m2fa.totp_secret) {
      throw AppException.badRequest(
        ERROR_CODE.TWO_FACTOR_AUTHENTICATOR_NOT_SET_UP,
      );
    }

    const verified = speakeasy.totp.verify({
      secret: m2fa.totp_secret,
      encoding: 'base32',
      token: otp_code,
      window: TOTP_WINDOW,
    });
    if (!verified) {
      throw new AppException(HttpStatus.UNAUTHORIZED, ERROR_CODE.TWO_FACTOR_CODE_INVALID);
    }

    const {
      access_token,
      access_token_expires_at,
      refresh_token,
      refresh_token_expires_at,
    } = this.generateTokens({
      user_id: user_id,
      session_id,
      m2fa_authenticated: true,
      m2fa_required: true,
    });
    if (auth_type === 'cookie') {
      const cookieOptions = this.getCookieOptions();
      res.cookie(authCookieName(), access_token, {
        ...cookieOptions,
        expires: access_token_expires_at,
      });
      res.cookie(refreshCookieName(), refresh_token, {
        ...cookieOptions,
        expires: refresh_token_expires_at,
      });
    } else {
      return {
        access_token,
        access_token_expires_at,
        refresh_token,
        refresh_token_expires_at,
      };
    }
  }

  async sendOtpTelegram(user_id: number, chat_id: string) {
    const user = await this.userRepository.findOne({ where: { id: user_id } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const token_id = crypto.randomUUID();
    const token = `${user.id}:${token_id}:${Date.now()}`;
    const secret = new OTPAuth.Secret({ size: 20 });

    const appName = this.configService.getOrThrow<string>('APP_NAME');

    const totp = new OTPAuth.TOTP({
      issuer: appName || 'YourApp',
      label: user.email,
      algorithm: 'SHA1',
      digits: 6,
      period: TOTP_PERIOD,
      secret: secret,
    });

    // Generate OTP
    const otp = totp.generate();

    const otpData = JSON.stringify({
      secret: secret.base32,
      attempts: 0,
      created_at: Date.now(),
      chat_id,
    });

    const expired_at = new Date(Date.now() + EXPIRED_OTP_EMAIL);

    await this.redisClient.setex(
      `telegram-otp:${token}`,
      EXPIRED_OTP_EMAIL / 1000,
      otpData,
    );

    await this.emailQueue.add(
      'telegram-otp',
      {
        template: EMAIL_TEMPLATES.telegramOtp,
        to: user.email,
        subject: EMAIL_SUBJECTS.telegramOtp,
        context: {
          lang: 'fr' as const,
          username: user.full_name || user.email,
          otp,
          expiryTime: expired_at,
        },
      },
      { removeOnComplete: true },
    );

    return {
      message: 'OTP sent successfully',
      expires_in: new Date(Date.now() + EXPIRED_OTP_EMAIL),
      token,
    };
  }

  async verifyOtpTelegram(user_id: number, otp_code: string, token: string) {
    const otpToken = await this.redisClient.get(`telegram-otp:${token}`);

    if (!otpToken) {
      throw AppException.badRequest(ERROR_CODE.TWO_FACTOR_OTP_EXPIRED);
    }

    const otpData = JSON.parse(otpToken);

    if (otpData.attempts >= 4) {
      await this.redisClient.del(`telegram-otp:${token}`);
      throw new AppException(HttpStatus.UNAUTHORIZED, ERROR_CODE.TWO_FACTOR_TOO_MANY_ATTEMPTS);
    }

    const totp = new OTPAuth.TOTP({
      issuer: this.configService.getOrThrow<string>('APP_NAME') || 'YourApp',
      label: `Telegram:${otpData.chat_id}`,
      algorithm: 'SHA1',
      digits: 6,
      period: TOTP_PERIOD,
      secret: OTPAuth.Secret.fromBase32(otpData.secret),
    });

    const delta = totp.validate({
      token: otp_code,
      window: TOTP_WINDOW,
    });

    if (delta === null) {
      otpData.attempts += 1;
      const ttl = await this.redisClient.ttl(`telegram-otp:${token}`);
      await this.redisClient.setex(
        `telegram-otp:${token}`,
        ttl > 0 ? ttl : 60,
        JSON.stringify(otpData),
      );

      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        ERROR_CODE.TWO_FACTOR_OTP_INVALID,
        { remaining: 4 - otpData.attempts },
      );
    }
    await this.redisClient.del(`telegram-otp:${token}`);

    return true;
  }

  private checkPermissions(
    user: User,
    requiredPermissions: PermissionRequirement[],
  ) {
    const userRoles = user.roles || [];
    const userPermissions = new Set<string>();

    // Unpack ALL role permissions → unique Set (auto de-dups)
    for (const role of userRoles) {
      for (const perm of role.permissions || []) {
        userPermissions.add(perm);
      }
    }

    for (const requirement of requiredPermissions) {
      const ressource = requirement.resource;
      const actions = requirement.actions;

      for (const action of actions) {
        const permString = `${ressource}:${action}`;
        if (!userPermissions.has(permString)) {
          return {
            allowed: false,
            reason: `Missing required permission: ${permString}`,
            metadata: {
              required_permission: permString,
            },
          };
        }
      }
    }
    return { allowed: true };
  }

  async me(user_id: number, dto: OptionUserDto) {
    const user = await this.usersService.me(user_id, dto);
    return user;
  }

  async updateMe(user_id: number, dto: UpdateUserMeDto) {
    const user = await this.usersService.updateMe(user_id, dto);
    return user;
  }

  async SoftDeleteMe(user_id: number) {
    return await this.usersService.softDeleteMe(user_id);
  }

  async deactivateMe(user_id: number) {
    return await this.usersService.deactivateMe(user_id);
  }

  async restoreMe(user_id: number) {
    return await this.usersService.restoreMe(user_id);
  }

  async activateMe(user_id: number) {
    return await this.usersService.activateMe(user_id);
  }

  async updateMySettings(user_id: number, dto: UpdateUserSettingsMeDto) {
    return this.usersService.updateUserSettingsMe(user_id, dto);
  }

  async getMySettings(user_id: number) {
    return await this.usersService.getUserSettingsMe(user_id);
  }

  private async generateForcedPasswordResetToken(
    user_id: number,
    queryRunner: QueryRunner,
  ) {
    const token = crypto.randomBytes(32).toString('hex');
    const expires_at = new Date(Date.now() + EXPIRED_FORCED_PASSWORD_RESET);

    const tokenEntity = queryRunner.manager.create(Token, {
      user_id,
      token,
      type: TOKEN_TYPE.password_forced_reset,
      expires_at,
    });
    await queryRunner.manager.save(tokenEntity);

    return token;
  }

  private userSanitizer(user: User) {
    // on_boarding_completed rides along as a plain column, so the login
    // and register responses already tell the client whether to route
    // into the onboarding flow — no join, no follow-up request.
    const { password, ...sanitizedUser } = user;
    return sanitizedUser;
  }

  private async assertCooldown(
    key: string,
    baseSeconds: number,
    action:
      | 'verify_email'
      | 'reset_password'
      | 'change_email'
      | 'm2fa_otp'
      | 'telegram_otp',
    scope: 'otp' | 'link',
  ) {
    const ttl = await this.redisClient.ttl(key);

    if (ttl > 0) {
      throw new HttpException(
        {
          message: 'Please wait before requesting another email.',
          code: 'EMAIL_RESEND_COOLDOWN',
          requiresAction: 'wait',
          metadata: {
            action,
            scope,
            cooldown_seconds: ttl,
            retry_after_seconds: ttl,
            can_resend_at: new Date(Date.now() + ttl * 1000).toISOString(),
          },
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const attemptsKey = `${key}:attempts`;
    const attempts = await this.redisClient.incr(attemptsKey);

    if (attempts === 1) {
      await this.redisClient.expire(attemptsKey, 24 * 60 * 60);
    }

    const maxSeconds = 15 * 60;
    const cooldownSeconds = Math.min(
      baseSeconds * 2 ** (attempts - 1),
      maxSeconds,
    );

    await this.redisClient.set(key, '1', 'EX', cooldownSeconds);

    return {
      attempts,
      cooldown_seconds: cooldownSeconds,
      can_resend_at: new Date(
        Date.now() + cooldownSeconds * 1000,
      ).toISOString(),
    };
  }

  private async resetCooldown(key: string) {
    await this.redisClient.del(key, `${key}:attempts`);
  }

  private buildSendActionResponse(params: {
    message: string;
    action: 'reset_password' | 'verify_email' | 'change_email' | 'm2fa_otp';
    delivery_mode: 'otp' | 'link';
    expires_at: Date;
    token?: string;
    // The cooldown assertCooldown just started for this send — handed
    // back so the frontend can seed its own countdown/disabled-button
    // state from the real server-enforced value instead of guessing one.
    cooldown_seconds?: number;
  }) {
    return {
      message: params.message,
      action: params.action,
      delivery_channel: 'email' as const,
      delivery_mode: params.delivery_mode,
      expires_at: params.expires_at,
      ...(params.token ? { token: params.token } : {}),
      ...(params.cooldown_seconds !== undefined
        ? { cooldown_seconds: params.cooldown_seconds }
        : {}),
    };
  }
}
