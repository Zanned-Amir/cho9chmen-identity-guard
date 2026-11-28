import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { type Profile, Strategy } from 'passport-google-oauth20';
import type { GoogleOAuthConfig } from '../auth-google/config/google-oauth.config.types';
import { OauthService } from '../oauth.service';
import { normalizeGoogleProfile } from '../auth-google/utils/normalize-profile.utils';
import { validateOAuthState } from '../utils/validate-oauth-state.utils';
import type { User } from '../../users/entities/user.entity';
@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy) {
  private readonly logger = new Logger(GoogleStrategy.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly oauthService: OauthService,
  ) {
    const config = configService.getOrThrow<GoogleOAuthConfig>('oauth.google');
    super({
      clientID: config.clientId,
      clientSecret: config.clientSecret,
      callbackURL: config.callbackUrl,
      scope: ['email', 'profile'],
      passReqToCallback: true,
    });
  }

  /**
   * No `done` parameter — @nestjs/passport's own PassportStrategy mixin
   * already calls it exactly once, with whatever this returns (or the
   * error it throws). This used to take `done` and call it manually
   * *and* fall through with no `return`, which made the mixin call
   * `done(null, undefined)` a second time right after our own real
   * `done(null, user)` — a spurious second guard invocation
   * (`GoogleAuthGuard.handleRequest` firing twice, the second time with
   * `user: false`) on every single login, successful or not. That's what
   * "Unexpected OAuth failure — err: null; info: undefined" alongside an
   * otherwise-successful login actually was.
   */
  async validate(
    req: any,
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
  ): Promise<User> {
    try {
      const state = req.query.state as string; // Extract state from query parameters

      if (!profile) {
        throw new BadRequestException('Google profile is undefined');
      }

      // Validate state parameter BEFORE processing
      validateOAuthState(state);

      const normalized_data = normalizeGoogleProfile(profile);

      req.oauth_profile = normalized_data;

      return await this.oauthService.verifyOAuthAccount(normalized_data, state);
    } catch (error) {
      this.logger.error(
        `Google OAuth validation error: ${error.message}`,
        error,
      );
      throw error;
    }
  }
}
