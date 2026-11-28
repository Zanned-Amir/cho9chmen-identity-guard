import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { AuthorizationGuard } from 'src/modules/identity/auth/guards/authorization.guard';
import { JwtAuthGuard } from 'src/modules/identity/auth/guards/jwt-auth.guard';
import { BackofficeIpGuard } from './backoffice-ip.guard';
import { MaintenanceGuard } from './maintenance.guard';
import { Reflector } from '@nestjs/core';
import { API_KEY_AUTH_METADATA } from 'src/modules/platform/api-access/decorators/api-key-permissions.decorator';
import { ApiKeyGuard } from 'src/modules/platform/api-access/guards/api-key.guard';
import { OrganizationGuard } from 'src/modules/identity/organization/guards/organization.guard';

@Injectable()
export class GlobalGuard implements CanActivate {
  constructor(
    private jwtGuard: JwtAuthGuard,
    private authGuard: AuthorizationGuard,
    private backofficeIpGuard: BackofficeIpGuard,
    private maintenanceGuard: MaintenanceGuard,
    private reflector: Reflector,
    private apiKeyGuard: ApiKeyGuard,
    private organizationGuard: OrganizationGuard,
  ) {}

  async canActivate(context: ExecutionContext) {
    // APP_GUARD also runs on gateway message handlers, but this chain is
    // HTTP-only (Passport reads the request). Sockets authenticate at the
    // handshake (WsAuthMiddleware) and gateways apply WsAuthorizationGuard.
    if (context.getType() !== 'http') {
      return true;
    }

    // An API-key route takes a different chain entirely: there is no
    // session to authenticate, no CASL ability to consult and no
    // backoffice network rule to apply. Decided here rather than by
    // stacking @UseGuards on each external controller, so a new one
    // cannot be added without picking up the whole chain.
    //
    // Deliberately not @Public(): that makes JwtAuthGuard return early
    // without populating request.user, which is exactly what once left
    // MaintenanceGuard unable to see a staff session on upload routes.
    const usesApiKey = this.reflector.getAllAndOverride<boolean>(
      API_KEY_AUTH_METADATA,
      [context.getHandler(), context.getClass()],
    );

    if (usesApiKey) {
      await this.apiKeyGuard.canActivate(context);
      // Still subject to maintenance mode: these routes are read-only
      // today (MaintenanceGuard lets GETs through), so this costs
      // nothing now and means a future write endpoint is covered by the
      // store-wide switch instead of quietly bypassing it.
      await this.maintenanceGuard.canActivate(context);
      return true;
    }

    await this.jwtGuard.canActivate(context);

    // Between authentication and authorization: it needs `request.user`
    // to know whether this is a staff session, and refusing on network
    // grounds should not depend on the caller also holding the right
    // permission for the route they happened to hit.
    this.backofficeIpGuard.canActivate(context);

    // Also ahead of the permission check — a write refused for being
    // read-only-during-maintenance shouldn't first have to clear
    // "does this caller even have the permission to attempt it". Awaited:
    // MaintenanceGuard verifies the caller's token itself on @Public()
    // routes (request.user isn't there yet to read), so this can throw
    // asynchronously — missing the await would let that rejection escape
    // unhandled instead of surfacing as the 503 it's supposed to be.
    await this.maintenanceGuard.canActivate(context);

    await this.authGuard.canActivate(context);

    // Last: on routes marked @OrganizationPermissions, resolves the
    // x-organization-id organization and checks the caller's role in it.
    await this.organizationGuard.canActivate(context);

    return true;
  }
}
