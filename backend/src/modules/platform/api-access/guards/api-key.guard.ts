import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { AppException } from 'src/common/errors/app.exception';
import { ERROR_CODE } from 'src/common/errors/error-codes';
import { ApiKeyService } from '../keys/api-key.service';
import { ApiKeyRateLimitService } from '../keys/api-key-rate-limit.service';
import {
  API_KEY_PERMISSIONS_METADATA,
  type ApiKeyPermissionRequirement,
} from '../decorators/api-key-permissions.decorator';
import {
  API_KEY_STATUS,
  assertApiKeyGrants,
} from '../types/api-key.types';
import type { ApiKey } from '../entities/api-key.entity';

/** What an authenticated API-key request carries downstream. */
export interface ApiKeyRequest extends Request {
  apiKey?: ApiKey;
}

/**
 * The whole API-key chain: authenticate, meter, authorize.
 *
 * This was three guards. They were never used apart — GlobalGuard called
 * all three, always in that order, and nothing else referenced them — so
 * the split bought nothing but three DI registrations and three imports.
 * The house pattern of small composable guards (JwtAuthGuard,
 * TurnstileGuard, BackofficeNetworkGuard) earns its keep because those
 * *are* applied independently with @UseGuards; these never were.
 *
 * The logic still doesn't live here. Verification is ApiKeyService,
 * metering is ApiKeyRateLimitService, and the grant check is a pure
 * function — so this class is only sequencing, and each piece stays
 * testable without faking a request. What is left here is the part that
 * genuinely is HTTP: reading the credential off the request and putting
 * the rate-limit figures into headers.
 *
 * Order matters and is the reason it reads top to bottom:
 *   1. authenticate — everything after needs to know which key this is;
 *   2. rate limit — keyed on that key, and it must apply even to a caller
 *      who is about to be refused for scope, or a loop of forbidden
 *      requests would be free;
 *   3. authorize — the cheapest check, so it goes last.
 */
@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly apiKeys: ApiKeyService,
    private readonly rateLimit: ApiKeyRateLimitService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<ApiKeyRequest>();
    const response = context.switchToHttp().getResponse<Response>();

    const key = await this.authenticate(request);
    request.apiKey = key;

    const verdict = await this.rateLimit.consume(key.key_id);
    // Advertised on every response, not just refusals.
    response.setHeader('X-RateLimit-Limit', String(verdict.limit));
    response.setHeader('X-RateLimit-Remaining', String(verdict.remaining));
    response.setHeader('X-RateLimit-Quota', String(verdict.quota));
    response.setHeader(
      'X-RateLimit-Quota-Remaining',
      String(verdict.quotaRemaining),
    );

    assertApiKeyGrants(
      this.reflector.getAllAndOverride<ApiKeyPermissionRequirement[]>(
        API_KEY_PERMISSIONS_METADATA,
        [context.getHandler(), context.getClass()],
      ),
      key.permissions,
    );

    // Bookkeeping only, and fire-and-forget: a write to last_used must
    // never be able to fail a consumer's read.
    void this.apiKeys.touchApiKey(key, this.callerIp(request));

    return true;
  }

  /**
   * Resolves the presented credential, or refuses with the reason.
   *
   * Status, expiry and address are judged here rather than inside
   * ApiKeyService.verifyApiKey so that "revoked" stays distinguishable
   * from "disabled" from "never existed" — a consumer can act on the
   * difference, and the service stays a plain lookup.
   */
  private async authenticate(request: ApiKeyRequest): Promise<ApiKey> {
    const presented = this.extractKey(request);
    if (!presented) {
      throw AppException.forbidden(ERROR_CODE.API_KEY_MISSING);
    }

    const key = await this.apiKeys.verifyApiKey(presented);
    if (!key) {
      throw AppException.forbidden(ERROR_CODE.API_KEY_INVALID);
    }

    if (key.status === API_KEY_STATUS.revoked) {
      throw AppException.forbidden(ERROR_CODE.API_KEY_REVOKED);
    }
    if (key.status === API_KEY_STATUS.disabled) {
      throw AppException.forbidden(ERROR_CODE.API_KEY_DISABLED);
    }
    if (key.expires_at && key.expires_at.getTime() <= Date.now()) {
      throw AppException.forbidden(ERROR_CODE.API_KEY_EXPIRED);
    }

    // After the key resolves, not before: a wrong address on a valid key
    // is worth telling the consumer about specifically, while an unknown
    // key should reveal nothing either way.
    const ip = this.callerIp(request);
    if (key.allowed_ips?.length && (!ip || !key.allowed_ips.includes(ip))) {
      throw AppException.forbidden(ERROR_CODE.API_KEY_IP_NOT_ALLOWED, {
        ip: ip ?? null,
      });
    }

    return key;
  }

  /**
   * `Authorization: Bearer <key>` preferred, `X-API-Key` accepted because
   * several integration platforms cannot set an Authorization header.
   *
   * Never read from the query string: URLs end up in access logs, proxy
   * logs and Referer headers, which is how a key leaks without anyone
   * doing anything wrong.
   */
  private extractKey(request: Request): string | null {
    const header = request.headers.authorization;
    if (header?.startsWith('Bearer ')) {
      const value = header.slice(7).trim();
      if (value) return value;
    }

    const apiKeyHeader = request.headers['x-api-key'];
    if (typeof apiKeyHeader === 'string' && apiKeyHeader.trim()) {
      return apiKeyHeader.trim();
    }

    return null;
  }

  private callerIp(request: Request): string | null {
    const forwarded = request.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.trim()) {
      return forwarded.split(',')[0].trim();
    }
    return request.ip ?? null;
  }
}
