import {
  ForbiddenException,
  Injectable,
  Logger,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';

import {
  BackofficeIpAccessService,
  BACKOFFICE_BYPASS_COOKIE,
} from '../services/backoffice-ip-access.service';

/**
 * The error code the frontend keys on to show the bypass prompt instead
 * of a generic "access denied" page. Sent in the response body so the
 * client can tell this apart from an ordinary permission failure.
 */
export const BACKOFFICE_IP_BLOCKED_CODE = 'BACKOFFICE_IP_BLOCKED';

/**
 * Refuses staff sessions coming from outside the allowed networks.
 *
 * Gating on *who the caller is* rather than *which route they hit* is
 * deliberate. Tagging every admin endpoint with a decorator means the
 * gate is only as good as the last person who remembered to add it — one
 * new controller and there's a hole. A staff session is a staff session
 * on every route, so this covers the whole admin surface, including
 * endpoints written after this guard, and leaves the storefront alone.
 *
 * Runs after JwtAuthGuard, so `request.user` and its roles are loaded.
 */
@Injectable()
export class BackofficeIpGuard implements CanActivate {
  private readonly logger = new Logger(BackofficeIpGuard.name);

  constructor(private readonly access: BackofficeIpAccessService) {}

  canActivate(context: ExecutionContext): boolean {
    if (!this.access.isEnabled()) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user as
      | { id?: number; email?: string; roles?: { is_internal?: boolean }[] }
      | undefined;

    // Anonymous and customer traffic is none of this guard's business.
    const isInternal = user?.roles?.some((role) => role.is_internal === true);
    if (!isInternal) return true;

    const ip = this.access.resolveClientIp(request);
    if (this.access.isIpAllowed(ip)) return true;

    const bypass = request.cookies?.[BACKOFFICE_BYPASS_COOKIE];
    if (this.access.verifyBypassToken(bypass)) return true;

    this.logger.warn(
      `Backoffice access refused for "${user?.email ?? `user #${user?.id}`}" from ${ip ?? 'an unknown address'}`,
    );

    throw new ForbiddenException({
      // Structured, because the frontend has to distinguish this from a
      // role/permission denial to know whether offering the bypass
      // prompt would even help.
      code: BACKOFFICE_IP_BLOCKED_CODE,
      // English, like every other message this API returns; the French
      // wording the admin reads is built on the frontend from `code`.
      // Says nothing about a bypass existing — the escape hatch is not
      // advertised anywhere a refused caller can see it.
      message:
        'Backoffice access is restricted to approved networks. Connect from the company network.',
      client_ip: ip,
      bypass_available: this.access.hasBypassCode(),
    });
  }
}
