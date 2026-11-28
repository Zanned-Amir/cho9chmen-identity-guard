import { Inject, Injectable, Logger } from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS_CLIENT } from 'src/modules/integrations/redis/constant/redis.constant';

/** Days of per-day history kept. Enough for "is this key busier than
 * usual?" without turning Redis into a warehouse. */
const USAGE_RETENTION_DAYS = 30;
const USAGE_TTL_SECONDS = USAGE_RETENTION_DAYS * 86_400;

/** Endpoints tracked per key per day. A consumer hitting more distinct
 * paths than this is doing something worth looking at anyway. */
const TOP_ENDPOINT_LIMIT = 20;

export interface ApiKeyUsageSummary {
  today: number;
  last7Days: number;
  errorsToday: number;
  rateLimitedToday: number;
  perDay: { date: string; requests: number; errors: number }[];
  topEndpoints: { endpoint: string; requests: number }[];
}

/**
 * Per-key request counters.
 *
 * Counters in Redis, not a row per request. A partner integration polling
 * a catalogue produces far more requests than the shop produces orders,
 * so a request table would outgrow every business table here within
 * months and make the useful queries slow at exactly the moment they
 * matter. Everything below is O(1) increments against keys that expire on
 * their own; anything needing permanent history should be a daily
 * roll-up into Postgres, not a write on the request path.
 */
@Injectable()
export class ApiKeyUsageService {
  private readonly logger = new Logger(ApiKeyUsageService.name);

  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async recordApiKeyRequest(input: {
    keyId: string;
    endpoint: string;
    status: number;
  }): Promise<void> {
    try {
      const day = this.todayKey();
      const base = `api-key:usage:${input.keyId}`;
      const pipeline = this.redis.pipeline();

      pipeline.incr(`${base}:req:${day}`);
      pipeline.expire(`${base}:req:${day}`, USAGE_TTL_SECONDS);

      if (input.status >= 400) {
        pipeline.incr(`${base}:err:${day}`);
        pipeline.expire(`${base}:err:${day}`, USAGE_TTL_SECONDS);
      }
      if (input.status === 429) {
        pipeline.incr(`${base}:429:${day}`);
        pipeline.expire(`${base}:429:${day}`, USAGE_TTL_SECONDS);
      }

      pipeline.zincrby(`${base}:endpoints:${day}`, 1, input.endpoint);
      pipeline.expire(`${base}:endpoints:${day}`, USAGE_TTL_SECONDS);

      await pipeline.exec();
    } catch (error) {
      // Monitoring must never be able to fail the request it monitors.
      this.logger.warn(
        `Could not record API key usage: ${(error as Error).message}`,
      );
    }
  }

  async summariseApiKeyUsage(keyId: string): Promise<ApiKeyUsageSummary> {
    const empty: ApiKeyUsageSummary = {
      today: 0,
      last7Days: 0,
      errorsToday: 0,
      rateLimitedToday: 0,
      perDay: [],
      topEndpoints: [],
    };

    try {
      const base = `api-key:usage:${keyId}`;
      const days = this.recentDayKeys(USAGE_RETENTION_DAYS);
      const today = days[days.length - 1];

      const [requests, errors] = await Promise.all([
        this.redis.mget(days.map((day) => `${base}:req:${day}`)),
        this.redis.mget(days.map((day) => `${base}:err:${day}`)),
      ]);

      const perDay = days.map((date, index) => ({
        date,
        requests: Number(requests[index] ?? 0),
        errors: Number(errors[index] ?? 0),
      }));

      const [rateLimited, topRaw] = await Promise.all([
        this.redis.get(`${base}:429:${today}`),
        this.redis.zrevrange(
          `${base}:endpoints:${today}`,
          0,
          TOP_ENDPOINT_LIMIT - 1,
          'WITHSCORES',
        ),
      ]);

      const topEndpoints: { endpoint: string; requests: number }[] = [];
      for (let i = 0; i < topRaw.length; i += 2) {
        topEndpoints.push({
          endpoint: topRaw[i],
          requests: Number(topRaw[i + 1] ?? 0),
        });
      }

      const last7 = perDay.slice(-7).reduce((sum, d) => sum + d.requests, 0);
      const todayRow = perDay[perDay.length - 1];

      return {
        today: todayRow?.requests ?? 0,
        last7Days: last7,
        errorsToday: todayRow?.errors ?? 0,
        rateLimitedToday: Number(rateLimited ?? 0),
        perDay,
        topEndpoints,
      };
    } catch (error) {
      this.logger.warn(
        `Could not read API key usage: ${(error as Error).message}`,
      );
      return empty;
    }
  }

  private todayKey(): string {
    return new Date().toISOString().slice(0, 10);
  }

  private recentDayKeys(count: number): string[] {
    const days: string[] = [];
    for (let i = count - 1; i >= 0; i--) {
      days.push(new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10));
    }
    return days;
  }
}
