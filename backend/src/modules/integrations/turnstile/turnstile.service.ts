import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/**
 * Cloudflare Turnstile token verification for the endpoints with no
 * account to rate-limit against (AppConfig.turnstile_enabled, flipped from
 * the security settings).
 *
 * No official Cloudflare Node SDK for Turnstile exists, so this talks to
 * `siteverify` directly over HTTP.
 */
@Injectable()
export class TurnstileService {
  private readonly logger = new Logger(TurnstileService.name);
  private readonly secretKey?: string;

  constructor(
    private readonly http: HttpService,
    private readonly config: ConfigService,
  ) {
    // Optional, not getOrThrow: Turnstile is opt-in — most
    // environments (local dev, a fresh pre-prod box) never configure it,
    // and the app has to boot fine either way. `enabled` is what actually
    // gates whether the missing key matters.
    this.secretKey =
      this.config.get<string>('TURNSTILE_SECRET_KEY') || undefined;
  }

  /**
   * `enabled` is the caller's own read of AppConfig.turnstile_enabled
   * (this service doesn't know about AppConfig) — true immediately
   * when it's false, so switching the backoffice toggle off drops
   * enforcement with no redeploy needed. When it's on but the secret key
   * was never set in .env, this fails closed (rejects) and logs loudly,
   * rather than silently waving every request through as if the check
   * never existed — an admin who turned protection on gets a broken
   * widget rather than no protection at all.
   */
  async verify(
    token: string | undefined,
    enabled: boolean,
    remoteIp?: string,
  ): Promise<boolean> {
    if (!enabled) return true;

    if (!this.secretKey) {
      this.logger.error(
        'turnstile_enabled is true but TURNSTILE_SECRET_KEY is not configured — rejecting until it is set.',
      );
      return false;
    }

    if (!token) return false;

    try {
      const response = await firstValueFrom(
        this.http.post<{ success: boolean; ['error-codes']?: string[] }>(
          VERIFY_URL,
          {
            secret: this.secretKey,
            response: token,
            ...(remoteIp && { remoteip: remoteIp }),
          },
        ),
      );

      if (!response.data.success) {
        this.logger.warn(
          `Turnstile rejected a token: ${(response.data['error-codes'] ?? []).join(', ') || 'no reason given'}`,
        );
      }

      return response.data.success === true;
    } catch (error) {
      this.logger.warn(
        'Turnstile verification request failed',
        error instanceof Error ? error.stack : error,
      );
      return false;
    }
  }
}
