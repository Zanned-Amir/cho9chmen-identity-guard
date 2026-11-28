import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { OAuthAccount } from './entities/oauth_account.entity';
import { Repository } from 'typeorm';
import { paginate, type PaginateQuery } from 'nestjs-paginate';
import { oauthAccountPaginationConfig } from './pagination/oauth.pagination';
import type { UpdateOAuthDto } from './dto/update-oauth.dto';
import type { OAuthProfile } from './types/oauth-provider.interface';
import { UsersService } from '../users/users.service';
import { User } from '../users/entities/user.entity';
import type { SessionDto } from '../auth/dto/session.dto';
import { AuthService } from '../auth/auth.service';
import type { Response } from 'express';
import { extractStateGoogle } from './auth-google/utils/extract-state.utils';

import Redis from 'ioredis';
import type { OAUTH_PROVIDER } from './types/outh.type';
import * as bcrypt from 'bcrypt';

import { ConfigService } from '@nestjs/config';

import { PreProdAccessService } from 'src/common/services/pre-prod-access.service';
import { REDIS_CLIENT } from 'src/modules/integrations/redis/constant/redis.constant';
import { SALT_ROUNDS } from '../auth/constant/auth.constant';

@Injectable()
export class OauthService {
  private readonly logger = new Logger(OauthService.name);
  constructor(
    @InjectRepository(OAuthAccount)
    private readonly oauthAccountRepository: Repository<OAuthAccount>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @Inject(REDIS_CLIENT)
    private readonly redisClient: Redis,
    private readonly userService: UsersService,
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
    private readonly preProdAccessService: PreProdAccessService,
  ) {}

  async getOAuthAccount(query: PaginateQuery) {
    return await paginate(
      query,
      this.oauthAccountRepository,
      oauthAccountPaginationConfig,
    );
  }

  async getOAuthAccountById(id: number) {
    return await this.oauthAccountRepository.findOne({
      where: { id },
      relations: ['user'],
    });
  }

  async updateOAuthAccount(id: number, dto: UpdateOAuthDto) {
    const result = await this.oauthAccountRepository.update(id, dto);
    if (result.affected === 0) {
      throw new NotFoundException(`OAuthAccount with id ${id} not found`);
    }
  }

  async deleteOAuthAccount(id: number) {
    const result = await this.oauthAccountRepository.delete(id);
    if (result.affected === 0) {
      throw new NotFoundException(`OAuthAccount with id ${id} not found`);
    }
  }

  async verifyOAuthAccount(
    profile: OAuthProfile,
    state: string,
  ): Promise<User> {
    const { device_fingerprint, auth_type, user_id, action, link_token } =
      extractStateGoogle(state);

    // Same normalization as NormalizedEmail on every password-flow DTO —
    // an OAuth provider's own casing isn't guaranteed, and every lookup
    // and new-account write below reads profile.email directly, so
    // normalizing it once here is what keeps a Google/Facebook/GitHub
    // sign-in matching an existing password account regardless of case.
    if (profile.email) {
      profile.email = profile.email.trim().toLowerCase();
    }

    this.logger.log(
      `Verifying OAuth account - Action: ${action}, Provider: ${profile.provider}`,
    );

    // The single choke point for all three providers — Google, Facebook
    // and GitHub strategies all resolve their user through here, so
    // gating once covers every social door into a pre-prod server.
    // Without this the allowlist would only cover password login and
    // anyone could still walk in with a Google account.
    this.preProdAccessService.assertEmailAllowed(profile.email);

    // Email verification check
    if (profile.email_verified === false) {
      throw new NotFoundException('Email not verified by OAuth provider');
    }

    const oauthAccount = await this.oauthAccountRepository.findOne({
      where: {
        provider: profile.provider,
        provider_account_id: profile.provider_id,
      },
      relations: ['user'],
    });

    if (action === 'link' && user_id && link_token) {
      this.logger.log(`Linking OAuth account to user ${user_id} as requested`);

      if (oauthAccount) {
        throw new BadRequestException(
          'OAuth account already linked to another user',
        );
      }

      const hashed_link_token = await this.redisClient.get(
        `oauth:link:${user_id}:${profile.provider}`,
      );

      if (!hashed_link_token) {
        throw new BadRequestException('Invalid or expired link token');
      }

      const isTokenValid = await bcrypt.compare(link_token, hashed_link_token);
      if (!isTokenValid) {
        throw new BadRequestException('Invalid link token');
      }
      await this.userService.linkOAuthAccount(user_id, profile);

      const user = await this.userRepository.findOne({
        where: { id: user_id },
      });
      if (!user) {
        throw new NotFoundException(`User with id ${user_id} not found`);
      }

      await this.redisClient.del(`oauth:link:${user_id}:${profile.provider}`);

      return user;
    }

    if (!oauthAccount && action === 'login') {
      const user = await this.userRepository.findOne({
        where: { email: profile.email },
      });

      // if user exists, link oauth account to existing user
      if (user) {
        await this.userService.linkOAuthAccount(user.id, profile);

        return user;

        // If user does not exist, create a new user and oauth account
      } else {
        const user = await this.userService.createOAuthUser(profile);

        return user;
      }
    }
    if (!oauthAccount && action !== 'login') {
      throw new NotFoundException(
        'No linked OAuth account found. Please register or link your OAuth account first.',
      );
    }

    // Was `oauthAccount!.user` — the `!` only told TypeScript to trust
    // this, it didn't make it true at runtime. If the `user` relation
    // ever came back empty (stale FK, a join hiccup, a soft-deleted
    // account), this silently returned `undefined` instead of throwing —
    // which Passport's OAuth2Strategy treats as a bare, reason-less
    // authentication failure (`done(null, undefined)` → `self.fail()`
    // with no message), surfacing to the visitor as an unexplained
    // "Une erreur est survenue. Réessayez." with nothing logged to
    // explain why. This turns that same condition into a real,
    // diagnosable error instead.
    if (!oauthAccount!.user) {
      throw new NotFoundException(
        `OAuth account ${oauthAccount!.id} has no linked user (user_id ${oauthAccount!.user_id})`,
      );
    }

    return oauthAccount!.user;
  }

  async linkOAuthAccount(user_id: number, provider: OAUTH_PROVIDER) {
    this.logger.log(
      `Attempting to link ${provider} account for user ${user_id}`,
    );

    const account = await this.oauthAccountRepository.findOne({
      where: {
        user_id,
        provider,
      },
    });
    if (account) {
      throw new BadRequestException(
        `${provider} account already linked to your account`,
      );
    }

    const checkOAuth = await this.oauthAccountRepository.findOne({
      where: {
        user_id,
        provider,
      },
    });

    if (checkOAuth) {
      throw new BadRequestException(
        `User already has a linked ${provider} account`,
      );
    }

    const uuid = crypto.randomUUID();
    const hash = await bcrypt.hash(uuid, SALT_ROUNDS);
    await this.redisClient.set(
      `oauth:link:${user_id}:${provider}`,
      hash,
      'EX',
      300, // 5 minutes expiration
    );
    const host = this.configService.getOrThrow<string>('FRONTEND_URL');

    const url = `${host}/api/oauth/${provider}/login?link_token=${uuid}&user_id=${user_id}&action=link`;
    const expires_at = new Date(Date.now() + 300 * 1000);

    this.logger.log(
      `Generated link token for ${provider} account linking, expires at ${expires_at}`,
    );

    return {
      success: true,
      url,
      expires_at,
      provider,
      message: `Click the link to authorize ${provider} account linking. The link expires in 5 minutes.`,
    };
  }

  async unlinkOAuthAccount(user_id: number, provider: OAUTH_PROVIDER) {
    this.logger.log(
      `Attempting to unlink ${provider} account for user ${user_id}`,
    );

    const account = await this.oauthAccountRepository.findOne({
      where: {
        user_id,
        provider,
      },
      relations: ['user'],
    });

    if (!account) {
      this.logger.warn(
        `No linked ${provider} account found for user ${user_id}`,
      );
      throw new NotFoundException(
        `No linked ${provider} account found. Please link a ${provider} account first.`,
      );
    }

    await this.oauthAccountRepository.remove(account);
    this.logger.log(
      `Successfully unlinked ${provider} account for user ${user_id}`,
    );

    return {
      success: true,
      message: `${provider} account successfully unlinked`,
      provider,
    };
  }

  /**
   * The login page to send someone back to when their account has no role
   * for the door they used, or null when the error is something else.
   */
  private resolveScopeDenialRedirect(
    error: unknown,
    login_scope: 'customer' | 'backoffice',
  ): string | null {
    const message = (
      error as { response?: { message?: string }; message?: string }
    )?.response?.message;

    const denied =
      message === AuthService.SCOPE_DENIED_BACKOFFICE ||
      message === AuthService.SCOPE_DENIED_CUSTOMER;
    if (!denied) return null;

    const host = this.configService.getOrThrow<string>('FRONTEND_URL');
    return login_scope === 'backoffice'
      ? `${host}/backoffice/auth/login?denied=not_staff`
      : `${host}/auth/login?denied=not_customer`;
  }

  /** Where to send the browser after a successful cookie-based OAuth
   * login.
   *
   * `redirect` arrives from a query param the caller controls, so it is
   * never trusted as-is — an attacker who can hand a victim an OAuth
   * login URL could otherwise bounce them to any site they like, carrying
   * the freshly-issued session. Only a path on our own frontend origin is
   * accepted; anything absolute, protocol-relative, or otherwise
   * off-origin falls back to that app's default landing page.
   */
  private resolveOAuthRedirect(
    redirect: string | null,
    login_scope: 'customer' | 'backoffice' = 'customer',
  ): string | null {
    const host = this.configService.getOrThrow<string>('FRONTEND_URL');
    const fallback =
      login_scope === 'backoffice'
        ? `${host}/backoffice/overview/dashboard`
        : `${host}/auth/oauth-callback`;

    if (!redirect) return fallback;

    // A relative path only. Rejecting "//evil.com" explicitly matters:
    // it's protocol-relative, so `new URL(...)` against our own origin
    // would happily resolve it to another host.
    if (!redirect.startsWith('/') || redirect.startsWith('//')) {
      this.logger.warn(
        `Rejected off-origin OAuth redirect "${redirect}" — using default`,
      );
      return fallback;
    }

    return `${host}${redirect}`;
  }

  async oAuthCallBack(
    user: User,
    state: string,
    dto: SessionDto,
    res: Response,
    provider: OAUTH_PROVIDER,
    profile: OAuthProfile,
  ) {
    const {
      device_fingerprint,
      auth_type,
      user_id,
      action,
      link_token,
      login_scope,
      redirect,
    } = extractStateGoogle(state);

    if (action === 'link' && user_id && link_token) {
      this.logger.log(
        `Linking ${profile?.provider} account for user ${user_id}`,
      );

      const oauthAccount = await this.oauthAccountRepository.findOne({
        where: {
          user_id,
          provider: provider,
        },
      });

      return {
        success: true,
        oauthAccount,
        message: `${profile?.provider} account linked successfully`,
      };
    }
    if (action === 'login') {
      if (user && user_id) {
        await this.oauthAccountRepository.update(
          {
            provider: provider,
            user_id,
          },
          {
            last_used_at: new Date(),
          },
        );
      }

      if (auth_type === 'cookie') {
        this.logger.log(`Logging in user ${user.id} with cookies`);

        let result: Awaited<
          ReturnType<typeof this.authService.loginWithCookies>
        >;
        try {
          result = await this.authService.loginWithCookies(
            user,
            dto,
            login_scope,
            res,
          );
        } catch (error) {
          // A wrong-scope refusal is the one failure the customer can act
          // on, so it goes back to the login page that refused them with a
          // reason the page renders — not to the generic OAuth error
          // callback, which is always the *storefront* one and would strand
          // someone who started at /backoffice on the wrong side of the app
          // with nothing said. Everything else keeps the existing handling.
          const denied = this.resolveScopeDenialRedirect(error, login_scope);
          if (!denied) throw error;

          this.logger.warn(
            `Refusing ${provider} login for user ${user.id}: no ${login_scope} role`,
          );
          res.status(302).location(denied);
          return;
        }

        // The browser is sitting on this API route as the tail end of a
        // full-page OAuth redirect chain — answering with JSON leaves the
        // user looking at a raw API response on the API domain. The
        // session cookies are already set on `res` by loginWithCookies, so
        // handing the browser back to the app is all that's left.
        //
        // Except when M2FA is still owed: loginWithCookies already set
        // cookies for a session that isn't fully authenticated yet
        // (JwtAuthGuard rejects it — see its own m2fa_required check), so
        // the password-login flow never lets the browser past this point
        // without first visiting the OTP page (LoginPage/LoginBaPage both
        // check `meta.is_m2fa_required` before deciding where to
        // navigate). This redirect-based flow had no equivalent check —
        // it always sent the browser straight to `target` regardless,
        // silently stranding an M2FA-enabled account in a half-signed-in
        // state: cookies present, but every subsequent request (including
        // the very next /me) kept failing that guard, which is exactly
        // what looked like "login succeeded, but bounced back to login
        // anyway" from the outside.
        const target = result.meta.is_m2fa_required
          ? `${this.configService.getOrThrow<string>('FRONTEND_URL')}${
              login_scope === 'backoffice'
                ? '/backoffice/auth/verify-otp'
                : '/auth/verify-otp?purpose=m2fa'
            }`
          : this.resolveOAuthRedirect(redirect, login_scope);
        if (target) {
          this.logger.log(`Redirecting ${provider} login to ${target}`);

          // Status + Location only — deliberately NOT res.redirect().
          //
          // The controller declares @Res({ passthrough: true }), which
          // means Nest still owns sending the response: it takes whatever
          // the handler returns, runs it through ResponseInterceptor and
          // calls res.json(). res.redirect() ends the response itself, so
          // Nest's send then threw ERR_HTTP_HEADERS_SENT — and
          // AllExceptionsFilter threw again trying to report it. The
          // browser was redirected correctly throughout; it just logged
          // two errors on every single OAuth login.
          //
          // Setting the status and Location without ending lets Nest send
          // its envelope as the body of a 302. That's a valid response —
          // a redirect may carry a body, and the browser follows Location
          // and discards it — and it keeps ResponseInterceptor as the one
          // place that builds response envelopes.
          res.status(302).location(target);
          return;
        }

        return result;
      } else if (auth_type === 'header') {
        this.logger.log(`Logging in user ${user.id} with headers`);
        return await this.authService.login(user, dto, login_scope);
      }
    }

    throw new BadRequestException('Invalid query parameters');
  }
}
