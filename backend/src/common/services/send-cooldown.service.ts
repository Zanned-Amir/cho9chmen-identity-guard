import { HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { REDIS_CLIENT } from 'src/modules/integrations/redis/constant/redis.constant';

/**
 * Rate-limits anything that sends an outbound message on a public or
 * lightly-gated endpoint — e-mail, SMS, or any channel added later. Every
 * send has a real per-message cost with its provider, so a caller who can
 * trigger one for free, repeatedly (retyping the same address, refreshing
 * a form), shouldn't be able to run that bill up.
 *
 * Channel-agnostic on purpose: this only meters a Redis key the caller
 * picks, so a namespaced key like `email:newsletter-confirm:<address>` or
 * `sms:otp:<phone>` is what actually separates one channel/action from
 * another — nothing here knows or cares which one it is.
 *
 * Flat cooldown, not exponential — every wait is exactly `baseSeconds`,
 * every time. AuthService's own assertCooldown doubles on each repeat
 * attempt (30s, 60s, 120s…); that made sense for its own five auth flows,
 * but a visitor retrying a newsletter signup or a contact form has no way
 * to know why the wait keeps changing, so this stays predictable instead
 * — AuthService's copy is untouched, its callers already depend on its
 * exact escalating behavior and error payload.
 */
@Injectable()
export class SendCooldownService {
  constructor(@Inject(REDIS_CLIENT) private readonly redisClient: Redis) {}

  /**
   * Throws 429 while `key` is still cooling down. Otherwise starts a fresh
   * `baseSeconds` cooldown and lets the caller through.
   */
  async assertCooldown(key: string, baseSeconds: number): Promise<void> {
    const ttl = await this.redisClient.ttl(key);

    if (ttl > 0) {
      throw new HttpException(
        {
          message: 'Please wait before trying again.',
          code: 'SEND_COOLDOWN',
          // Nested under metadata to match AuthService.assertCooldown's
          // exact shape — AllExceptionsFilter surfaces this as
          // details.metadata outside production, and the frontend's
          // getCooldownInfo already knows how to read that shape.
          metadata: {
            retry_after_seconds: ttl,
            can_retry_at: new Date(Date.now() + ttl * 1000).toISOString(),
          },
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    await this.redisClient.set(key, '1', 'EX', baseSeconds);
  }
}
