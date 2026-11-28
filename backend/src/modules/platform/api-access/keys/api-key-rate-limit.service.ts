import { Inject, Injectable } from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS_CLIENT } from 'src/modules/integrations/redis/constant/redis.constant';
import { AppException } from 'src/common/errors/app.exception';
import { ERROR_CODE } from 'src/common/errors/error-codes';

/** Short window, to absorb a misconfigured client hammering in a loop. */
const BURST_WINDOW_SECONDS = 60;
const BURST_LIMIT = 120;

/** Daily quota, to keep a well-behaved but greedy integration from
 * pulling the whole catalogue every few minutes. */
const DAILY_LIMIT = 20_000;

/** What the caller needs to advertise the limits on the response. */
export interface RateLimitVerdict {
  limit: number;
  remaining: number;
  quota: number;
  quotaRemaining: number;
}

/**
 * Per-key rate limiting.
 *
 * Keyed on the API key, not the caller's IP: a consumer platform calls
 * from a rotating pool of egress addresses, so an IP limit would either
 * be trivially bypassed or would throttle one tenant because of another.
 *
 * Fixed windows rather than a sliding log — two counters and no stored
 * history, which is what makes this cheap enough to sit in front of every
 * request. The edge case (a burst spanning a window boundary can reach 2x
 * briefly) is not worth a sorted set here.
 *
 * A service rather than a guard: it knows about counters, not about HTTP.
 * It returns the figures and lets the caller put them in headers, which
 * is also what makes it testable without faking a request/response pair.
 */
@Injectable()
export class ApiKeyRateLimitService {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  /**
   * Counts one request against the key and throws if it is over.
   *
   * Returns the current standing either way, so the limits can be
   * advertised on every response — a consumer's engineers can then back
   * off on their own instead of discovering the limit by hitting it.
   */
  async consume(keyId: string): Promise<RateLimitVerdict> {
    const unlimited: RateLimitVerdict = {
      limit: BURST_LIMIT,
      remaining: BURST_LIMIT,
      quota: DAILY_LIMIT,
      quotaRemaining: DAILY_LIMIT,
    };

    let burst = 0;
    let daily = 0;
    const burstKey = `api-key:rl:burst:${keyId}`;

    try {
      const day = new Date().toISOString().slice(0, 10);
      const dayKey = `api-key:rl:day:${keyId}:${day}`;

      const pipeline = this.redis.pipeline();
      pipeline.incr(burstKey);
      pipeline.expire(burstKey, BURST_WINDOW_SECONDS, 'NX');
      pipeline.incr(dayKey);
      pipeline.expire(dayKey, 86_400, 'NX');
      const results = await pipeline.exec();

      burst = Number(results?.[0]?.[1] ?? 0);
      daily = Number(results?.[2]?.[1] ?? 0);
    } catch {
      // A Redis outage must not take the whole external API down with it:
      // briefly unlimited beats wholly unavailable. Deliberately outside
      // the refusal checks below, so a limit we did compute still throws.
      return unlimited;
    }

    if (burst > BURST_LIMIT) {
      const retryAfter = await this.retryAfter(burstKey);
      throw AppException.forbidden(ERROR_CODE.API_KEY_RATE_LIMIT_EXCEEDED, {
        scope: 'burst',
        limit: BURST_LIMIT,
        retryAfterSeconds: retryAfter,
      });
    }

    if (daily > DAILY_LIMIT) {
      throw AppException.forbidden(ERROR_CODE.API_KEY_RATE_LIMIT_EXCEEDED, {
        scope: 'daily',
        limit: DAILY_LIMIT,
      });
    }

    return {
      limit: BURST_LIMIT,
      remaining: Math.max(0, BURST_LIMIT - burst),
      quota: DAILY_LIMIT,
      quotaRemaining: Math.max(0, DAILY_LIMIT - daily),
    };
  }

  private async retryAfter(burstKey: string): Promise<number> {
    try {
      return Math.max(1, await this.redis.ttl(burstKey));
    } catch {
      return BURST_WINDOW_SECONDS;
    }
  }
}
