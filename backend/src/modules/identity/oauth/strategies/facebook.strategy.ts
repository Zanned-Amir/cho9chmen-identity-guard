import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { type Profile, Strategy } from 'passport-facebook';

import type { FacebookOAuthConfig } from '../auth-facebook/config/facebook-oauth.config.types';
import { normalizeFacebookProfile } from '../auth-facebook/utils/normalize-profile';
import { validateOAuthState } from '../utils/validate-oauth-state.utils';
import { OauthService } from '../oauth.service';
import type { User } from '../../users/entities/user.entity';
@Injectable()
export class FacebookStrategy extends PassportStrategy(Strategy) {
  private readonly logger = new Logger(FacebookStrategy.name);
  constructor(
    private readonly configService: ConfigService,
    private readonly oauthService: OauthService,
  ) {
    const config =
      configService.getOrThrow<FacebookOAuthConfig>('oauth.facebook');
    super({
      clientID: config.appId,
      clientSecret: config.appSecret,
      callbackURL: config.callbackUrl,
      scope: ['email', 'public_profile'],
      profileFields: ['id', 'emails', 'name', 'displayName'],
      passReqToCallback: true,
      enableProof: true,
    });
  }

  // No `done` parameter — see GoogleStrategy.validate's own comment for
  // why manually calling it here caused a spurious second guard failure
  // on every login.
  async validate(
    req: any,
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
  ): Promise<User> {
    try {
      const state = req.query.state as string; // Extract state from query parameters

      if (!profile) {
        throw new BadRequestException('Facebook profile is undefined');
      }

      // Validate state parameter BEFORE processing
      validateOAuthState(state);

      const normalized_data = normalizeFacebookProfile(profile);

      req.oauth_profile = normalized_data;
      if (!normalized_data.email) {
        throw new BadRequestException('Facebook profile does not contain email');
      }

      return await this.oauthService.verifyOAuthAccount(normalized_data, state);
    } catch (error) {
      this.logger.error(
        `Facebook OAuth validation error: ${error.message}`,
        error,
      );
      throw error;
    }
  }
}
