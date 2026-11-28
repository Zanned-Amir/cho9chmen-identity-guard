import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { AppConfigService } from 'src/modules/platform/app-config/app-config.service';
import { TurnstileService } from 'src/modules/integrations/turnstile/turnstile.service';
import { AppException } from 'src/common/errors/app.exception';
import { ERROR_CODE } from 'src/common/errors/error-codes';

/**
 * Cloudflare Turnstile on the endpoints with no account behind them to
 * rate-limit against (password login, registration, any public form you
 * add). No decorator/metadata needed, since every route this guards needs
 * it unconditionally, never only sometimes.
 *
 * Reads `turnstile_token` off the body first, falling back to the query
 * string for GET routes.
 *
 * A no-op (returns true) whenever AppConfig.turnstile_enabled is off or
 * unconfigured — see AppConfigService.isTurnstileActive and
 * TurnstileService.verify's own comments for why.
 */
@Injectable()
export class TurnstileGuard implements CanActivate {
  constructor(
    private readonly turnstile: TurnstileService,
    private readonly appConfig: AppConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const token: string | undefined =
      request.body?.turnstile_token ?? request.query?.turnstile_token;

    const verified = await this.turnstile.verify(
      token,
      this.appConfig.isTurnstileActive(),
      request.ip,
    );

    if (!verified) {
      throw AppException.forbidden(ERROR_CODE.TURNSTILE_VERIFICATION_FAILED);
    }

    return true;
  }
}
