import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthService } from '../auth.service';
import type { AccessTokenPayload } from '../types/auth.interfaces';
import { authCookieName } from '../auth-cookies';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly configService: ConfigService,
    private readonly authService: AuthService
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (req: Request) => {
          const tokenFromCookie = req.cookies?.[authCookieName()];
          const authHeader = req.headers?.authorization;

          const tokenFromHeader =
            typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
              ? authHeader.replace('Bearer ', '')
              : undefined;

          return tokenFromCookie || tokenFromHeader;
        },
      ]),
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
      passReqToCallback: true,
    });
  }

  async validate(req: Request, payload: AccessTokenPayload) {
    const session_id = payload.session_id;
    if (session_id) {
      req.headers['x-session-id'] = session_id.toString();
    }
    const user = await this.authService.getUserJwt(payload.user_id);

    // Attach M2FA authentication state to user object
    (user as any).m2fa_authenticated = payload.m2fa_authenticated;
    (user as any).m2fa_required = payload.m2fa_required;
    return user;
  }
}
