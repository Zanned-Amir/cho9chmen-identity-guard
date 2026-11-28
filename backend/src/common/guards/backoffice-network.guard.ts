import {
  ForbiddenException,
  Injectable,
  Logger,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { User } from 'src/modules/identity/users/entities/user.entity';
import { handleOAuthGuardFailure } from 'src/modules/identity/oauth/guards/oauth-guard-failure.util';
import type { OAUTH_PROVIDER } from 'src/modules/identity/oauth/types/outh.type';

import {
  BACKOFFICE_NETWORK_KEY,
  type BackofficeNetworkOptions,
} from '../decorator/backoffice-network.decorator';
import {
  BackofficeIpAccessService,
  BACKOFFICE_BYPASS_COOKIE,
} from '../services/backoffice-ip-access.service';
import { BACKOFFICE_IP_BLOCKED_CODE } from './backoffice-ip.guard';

/** API error copy — English, like every other message this API returns. */
const REFUSAL_MESSAGE =
  'Backoffice access is restricted to approved networks. Connect from the company network.';

/**
 * The OAuth variant is French, because unlike the message above it isn't
 * an API error a client interprets — handleOAuthGuardFailure puts it
 * straight into the redirect URL and the error page renders it verbatim,
 * alongside its own French reasons ("Connexion annulée.").
 */
const REFUSAL_MESSAGE_OAUTH =
  "L'accès au backoffice est restreint depuis ce réseau. Connectez-vous depuis le réseau de l'entreprise.";

/**
 * The network gate for routes that *create* a staff session.
 *
 * Listed after the authentication guard it protects — `@UseGuards(
 * LocalAuthGuard, BackofficeNetworkGuard)` — because Nest runs a route's
 * guards in order, so by the time this one runs the strategy has already
 * resolved who is signing in.
 *
 * Distinct from BackofficeIpGuard, which is global and covers requests
 * that already carry a session. Login routes are `@Public()`, so the JWT
 * guard is skipped and the global gate has nobody to judge yet — which
 * is exactly the window an off-network sign-in would slip through.
 */
@Injectable()
export class BackofficeNetworkGuard implements CanActivate {
  private readonly logger = new Logger(BackofficeNetworkGuard.name);

  constructor(
    private readonly access: BackofficeIpAccessService,
    private readonly reflector: Reflector,
    private readonly configService: ConfigService,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const options = this.reflector.getAllAndOverride<BackofficeNetworkOptions>(
      BACKOFFICE_NETWORK_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!options || !this.access.isEnabled()) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    // A failed OAuth attempt already carries a redirect; nothing to gate.
    if (!user || user.__oauth_failed === true) return true;

    if (!(await this.isInternal(user))) return true;

    const ip = this.access.resolveClientIp(request);
    if (this.access.isIpAllowed(ip)) return true;
    if (this.access.verifyBypassToken(request.cookies?.[BACKOFFICE_BYPASS_COOKIE])) {
      return true;
    }

    this.logger.warn(
      `Backoffice sign-in refused for "${user.email ?? `user #${user.id}`}" from ${ip ?? 'an unknown address'}`,
    );

    if (options.onRefusal === 'redirect') {
      // Mirrors what the provider guards do on failure: set the redirect
      // and hand the controller a marker instead of throwing, so the 302
      // survives instead of being overwritten by AllExceptionsFilter's
      // json(). The controller's existing isOAuthFailureMarker check then
      // returns without doing any login work — no controller change.
      request.user = handleOAuthGuardFailure(
        this.configService,
        options.oauthProvider as OAUTH_PROVIDER,
        new ForbiddenException(REFUSAL_MESSAGE_OAUTH),
        null,
        context.switchToHttp().getResponse(),
      );
      return true;
    }

    throw new ForbiddenException({
      code: BACKOFFICE_IP_BLOCKED_CODE,
      message: REFUSAL_MESSAGE,
      client_ip: ip,
      bypass_available: this.access.hasBypassCode(),
    });
  }

  /**
   * Whether this account is staff.
   *
   * The roles relation is loaded for a password login but not for an
   * OAuth one (OauthService.verifyOAuthAccount resolves the user without
   * it), so a missing `roles` is re-read rather than assumed empty —
   * treating "not loaded" as "not staff" would let every OAuth sign-in
   * walk straight through this gate.
   */
  private async isInternal(user: {
    id?: number;
    roles?: { is_internal?: boolean }[];
  }): Promise<boolean> {
    if (Array.isArray(user.roles)) {
      return user.roles.some((role) => role.is_internal === true);
    }

    if (!user.id) return false;

    const withRoles = await this.userRepository.findOne({
      where: { id: user.id },
      relations: ['roles'],
      withDeleted: true,
    });

    return !!withRoles?.roles?.some((role) => role.is_internal);
  }
}
