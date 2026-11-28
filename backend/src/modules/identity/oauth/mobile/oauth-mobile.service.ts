import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client, type TokenPayload } from 'google-auth-library';
import { AuthService } from '../../auth/auth.service';
import type { SessionDto } from '../../auth/dto/session.dto';
import type { GoogleOAuthState } from '../auth-google/types/auth-google.types';
import { OauthService } from '../oauth.service';
import type { OAuthProfile } from '../types/oauth-provider.interface';
import { OAUTH_PROVIDER } from '../types/outh.type';
import type { GoogleMobileLoginDto } from './dto/google-mobile-login.dto';

/**
 * Native OAuth, kept apart from the browser flow.
 *
 * OauthService and OauthController exist for the web: a redirect chain
 * that ends by setting cookies or handing a browser back to the frontend.
 * Neither half of that can serve a phone — there is no cookie jar, and no
 * browser tab the app can read a JSON response out of — so the two flows
 * differ in everything except the part that actually matters.
 *
 * That shared part is not reimplemented here. Account resolution still
 * goes through OauthService.verifyOAuthAccount, the single choke point all
 * three browser providers use, and session issuing still goes through
 * AuthService.login. What lives in this file is only what is genuinely
 * native: verifying an id_token a mobile SDK produced, and knowing which
 * client ids are ours.
 *
 * Adding Apple or Facebook sign-in later means another method here and
 * another route on the mobile controller — not another branch inside the
 * web service.
 */
@Injectable()
export class OauthMobileService {
  private readonly logger = new Logger(OauthMobileService.name);

  constructor(
    private readonly oauthService: OauthService,
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Exchanges a Google id_token for this app's own session.
   *
   * The token comes from Google's native SDK on the device. Verifying it
   * here — rather than redirecting tokens back through a custom URL
   * scheme — is what keeps this safe on Android, where another app can
   * register the same scheme and these are backoffice credentials.
   */
  async loginWithGoogleIdToken(
    dto: GoogleMobileLoginDto,
    sessionData: SessionDto,
  ) {
    const audiences = this.resolveGoogleAudiences();

    if (audiences.length === 0) {
      throw new BadRequestException(
        'Google sign-in is not configured for mobile on this server',
      );
    }

    const client = new OAuth2Client();
    let payload: TokenPayload | undefined;

    try {
      const ticket = await client.verifyIdToken({
        idToken: dto.id_token,
        // The audience check is the whole point: without it any valid
        // Google token — including one minted for an unrelated app —
        // would sign somebody in here.
        audience: audiences,
      });
      payload = ticket.getPayload();
    } catch (error) {
      this.logger.warn(
        `Rejected Google id_token: ${error instanceof Error ? error.message : error}`,
      );
      throw new BadRequestException('Invalid Google token');
    }

    if (!payload?.sub || !payload.email) {
      throw new BadRequestException(
        'Google token did not carry an account identity',
      );
    }

    const profile: OAuthProfile = {
      provider: OAUTH_PROVIDER.google,
      provider_id: payload.sub,
      email: payload.email,
      // Google sends this as a boolean or the string "true" depending on
      // the token; verifyOAuthAccount refuses on an explicit `false`, and
      // coercing loosely here would turn an unverified address into a
      // verified one.
      email_verified: payload.email_verified === true,
      first_name: payload.given_name ?? null,
      last_name: payload.family_name ?? null,
      picture: payload.picture ?? null,
      raw_data: payload as Record<string, any>,
    };

    // The same state the browser guards build, assembled here because
    // there is no redirect to carry one. `action: login` and
    // `auth_type: header` are what verifyOAuthAccount expects, and header
    // is literally true of this flow — the app holds bearer tokens.
    const state: GoogleOAuthState = {
      device_fingerprint: sessionData.device_fingerprint ?? null,
      auth_type: 'header',
      user_id: null,
      action: 'login',
      link_token: null,
      login_scope: dto.login_scope,
      redirect: null,
    };

    const encodedState = Buffer.from(JSON.stringify(state)).toString('base64');

    // The shared choke point: the pre-prod allowlist, the email-verified
    // refusal and the account-linking rules all live there, and a second
    // door into the app that skipped them is exactly the hole this must
    // not open.
    const user = await this.oauthService.verifyOAuthAccount(
      profile,
      encodedState,
    );

    // Same payload as /auth/h/login, including the login-scope check that
    // refuses an account without an internal role on a backoffice sign-in.
    return await this.authService.login(user, sessionData, dto.login_scope);
  }

  /**
   * Every client id a mobile id_token may legitimately be addressed to.
   *
   * Native sign-in mints tokens whose `aud` is the *platform* client id
   * (Android, iOS) rather than the server's own, so this accepts a list
   * where the browser flow needs only the single GOOGLE_CLIENT_ID.
   */
  private resolveGoogleAudiences(): string[] {
    const configured =
      this.configService.get<string>('GOOGLE_MOBILE_CLIENT_IDS') ?? '';

    const audiences = configured
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);

    // The web client id is included because Expo's Google provider issues
    // id_tokens against it on Android.
    const webClientId = this.configService.get<string>('GOOGLE_CLIENT_ID');
    if (webClientId && !audiences.includes(webClientId)) {
      audiences.push(webClientId);
    }

    return audiences;
  }
}
