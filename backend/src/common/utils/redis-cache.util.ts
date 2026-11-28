import { Logger } from '@nestjs/common';
import type Redis from 'ioredis';

const logger = new Logger('RedisCache');

/** Shared TTL for every analytics read cached this way — heavy aggregation
 * endpoints (Overview/Traffic/Product analytics) all cache for the same 50
 * minutes so one clear-cache action and one mental model cover all of them. */
export const ANALYTICS_CACHE_TTL_SECONDS = 50 * 60;

/**
 * Get-or-compute-and-set JSON cache. Used by the analytics services
 * (Overview/Traffic/Product) so a heavy multi-query aggregation runs at most
 * once per TTL window instead of on every page view — a dashboard/report
 * page opened repeatedly, or a product details page visited often, would
 * otherwise re-run several joins/aggregates per view for data that doesn't
 * actually change second to second.
 *
 * Redis read/write failures degrade to "just compute it" (logged, not
 * thrown) — a cache outage should never turn into a broken analytics page.
 */
export async function cachedJson<T>(
  redis: Redis,
  key: string,
  ttlSeconds: number,
  factory: () => Promise<T>,
): Promise<T> {
  try {
    const hit = await redis.get(key);
    if (hit) return JSON.parse(hit) as T;
  } catch (error) {
    logger.warn(`Cache read failed for ${key}: ${(error as Error).message}`);
  }

  const result = await factory();

  try {
    await redis.set(key, JSON.stringify(result), 'EX', ttlSeconds);
  } catch (error) {
    logger.warn(`Cache write failed for ${key}: ${(error as Error).message}`);
  }

  return result;
}

/**
 * Deletes every cache key under a prefix (`${prefix}*`) — backs the manual
 * "clear analytics cache" action so a stale read (e.g. right after a bulk
 * data fix) doesn't have to wait out the full TTL. Uses SCAN in batches
 * rather than KEYS, so it doesn't block Redis even if the keyspace is large.
 */
export async function clearCacheByPrefix(
  redis: Redis,
  prefix: string,
): Promise<number> {
  let cursor = '0';
  let deleted = 0;

  do {
    const [nextCursor, keys] = await redis.scan(
      cursor,
      'MATCH',
      `${prefix}*`,
      'COUNT',
      200,
    );
    cursor = nextCursor;
    if (keys.length) {
      deleted += await redis.del(...keys);
    }
  } while (cursor !== '0');

  return deleted;
}
