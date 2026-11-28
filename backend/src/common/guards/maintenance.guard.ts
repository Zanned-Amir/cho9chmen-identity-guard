import {
  Injectable,
  ServiceUnavailableException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AppConfigService } from 'src/modules/platform/app-config/app-config.service';
import { AuthService } from 'src/modules/identity/auth/auth.service';
import type { AccessTokenPayload } from 'src/modules/identity/auth/types/auth.interfaces';
import { BYPASS_MAINTENANCE_KEY } from '../decorator/bypass-maintenance.decorator';
import { authCookieName } from '../../modules/identity/auth/auth-cookies';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** The structured error code the frontend keys on — same idea as
 * BackofficeIpGuard's BACKOFFICE_IP_BLOCKED_CODE, distinguishing this from
 * an ordinary failure so the UI can show "read-only, maintenance in
 * progress" instead of a generic error toast. */
export const MAINTENANCE_MODE_CODE = 'MAINTENANCE_MODE';

/**
 * App-wide read-only switch. While `is_under_maintenance` is on,
 * every write request (POST/PATCH/PUT/DELETE) from a customer/anonymous
 * caller is refused, except:
 *   - GET/HEAD/OPTIONS, always: reads never risk changing anything.
 *   - Routes explicitly marked @BypassMaintenance() (authentication, and
 *     the maintenance toggle itself — see that decorator's comment).
 *   - A staff session, on every route — UNLESS maintenance_blocks_backoffice
 *     is also on. Maintenance mode is for the storefront by default: the
 *     whole point of turning it on is so the team can keep working while
 *     customers see the takeover page.
 *     maintenance_blocks_backoffice is the opt-in for the rarer, bigger
 *     situation (a migration in progress, a data integrity incident) where
 *     staff writing concurrently is itself the risk — see its own comment
 *     on the entity.
 *
 * "On every route" is why this doesn't just read `request.user`: several
 * routes staff genuinely hit while editing (batch "get these images by
 * id" lookups, mainly) are also @Public() — reused by anonymous storefront
 * traffic — and JwtAuthGuard returns early on a @Public() route without
 * ever validating the token, so request.user is never populated there no
 * matter who's actually calling. Re-checking the cookie/header directly,
 * the same way JwtStrategy does, is what makes the staff exemption above
 * actually hold everywhere, not just on routes that happen to require a
 * permission.
 *
 * Gating on the request's method rather than on a per-controller allowlist
 * is deliberate, same reasoning as BackofficeIpGuard: one guard covers the
 * whole API surface, including anything written after this guard, instead
 * of being only as complete as whoever remembered to tag their new
 * endpoint.
 *
 * The storefront's own full-page "under maintenance" takeover is a
 * separate, frontend-side concern (StorefrontLayout reading the same
 * public config flag) — this guard is what makes that not just a UI
 * suggestion: even a direct API call can't mutate anything while it's on.
 */
@Injectable()
export class MaintenanceGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly appConfigService: AppConfigService,
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
    private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const config = this.appConfigService.getConfig();
    if (!config.is_under_maintenance) return true;

    const request = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(request.method)) return true;

    if ((await this.isInternalCaller(request)) && !config.maintenance_blocks_backoffice) {
      return true;
    }

    const bypass = this.reflector.getAllAndOverride<boolean>(
      BYPASS_MAINTENANCE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (bypass) return true;

    throw new ServiceUnavailableException({
      code: MAINTENANCE_MODE_CODE,
      message:
        this.appConfigService.getConfig().maintenance_message ||
        'The store is currently under maintenance. Only read access is available.',
    });
  }

  /**
   * Same "is this a staff session" check BackofficeIpGuard uses when
   * request.user is already there (an ordinary, non-@Public() route: runs
   * after JwtAuthGuard in GlobalGuard, so it's already loaded). On a
   * @Public() route it isn't, so this falls back to validating the token
   * itself — mirroring JwtStrategy exactly — before deciding. Any failure
   * (no cookie, expired/invalid token, deleted user) is treated the same
   * as a genuinely anonymous caller: it must never throw, since an
   * ordinary guest hitting a @Public() route during maintenance is the
   * normal case this guard exists to keep blocking.
   */
  private async isInternalCaller(request: Request): Promise<boolean> {
    const existingUser = (request as { user?: unknown }).user as
      | { roles?: { is_internal?: boolean }[] }
      | undefined;
    if (existingUser) {
      return existingUser.roles?.some((role) => role.is_internal === true) ?? false;
    }

    const token = this.extractToken(request);
    if (!token) return false;

    try {
      const payload = this.jwtService.verify<AccessTokenPayload>(token, {
        secret: this.configService.getOrThrow<string>('JWT_SECRET'),
      });
      const user = await this.authService.getUserJwt(payload.user_id);
      return user.roles?.some((role) => role.is_internal === true) ?? false;
    } catch {
      return false;
    }
  }

  /** Same extraction order as JwtStrategy's own extractor: cookie first,
   * falling back to a Bearer header. */
  private extractToken(request: Request): string | undefined {
    const tokenFromCookie = (request as any).cookies?.[authCookieName()];
    const authHeader = request.headers?.authorization;
    const tokenFromHeader =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice('Bearer '.length)
        : undefined;

    return tokenFromCookie || tokenFromHeader;
  }
}
