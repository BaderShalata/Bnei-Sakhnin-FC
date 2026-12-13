import { Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import type { ThrottlerStorage } from '@nestjs/throttler';
import type { ThrottlerStorageRecord } from '@nestjs/throttler/dist/throttler-storage-record.interface';
import Redis from 'ioredis';

/**
 * Rate limiting that survives a second API instance.
 *
 * The in-process default was documented in ARCHITECTURE §"partly built" for exactly this
 * reason: each instance kept its own counters, so running two instances silently doubled
 * every limit, and running ten during a match-day scale-up would have multiplied the search
 * rate limit by ten at the moment it matters most. The counters live in Redis now, shared by
 * every instance.
 *
 * The counting is one atomic script rather than INCR-then-EXPIRE, because the two-step
 * version has a real failure: a crash between the steps leaves a counter with no expiry,
 * which rate limits somebody for ever.
 *
 * **Redis being down fails open, loudly.** Refusing every request because the rate limiter's
 * storage is unreachable would turn a Redis blip into a full outage — the limiter exists to
 * protect the API, not to become its single point of failure. The trade-off is real (during
 * the blip there is effectively no limit) and it is logged at error level so the blip is not
 * silent.
 */
@Injectable()
export class RedisThrottlerStorage implements ThrottlerStorage, OnModuleDestroy {
  private readonly logger = new Logger(RedisThrottlerStorage.name);

  /**
   * Atomically: bump the counter, set the expiry only on first touch, and report both the
   * count and the time left. KEYS[1] is the counter; ARGV[1] the ttl in milliseconds.
   */
  private static readonly SCRIPT = `
    local count = redis.call('INCR', KEYS[1])
    if count == 1 then
      redis.call('PEXPIRE', KEYS[1], ARGV[1])
    end
    local ttl = redis.call('PTTL', KEYS[1])
    return {count, ttl}
  `;

  constructor(private readonly redis: Redis) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    try {
      const [count, pttl] = (await this.redis.eval(
        RedisThrottlerStorage.SCRIPT,
        1,
        `throttle:${throttlerName}:${key}`,
        String(ttl),
      )) as [number, number];

      const timeToExpire = Math.max(0, Math.ceil(pttl / 1000));
      return {
        totalHits: count,
        timeToExpire,
        isBlocked: count > limit,
        // Same clock as the window. A separate block duration would need its own key, and
        // nothing here configures one — passing the window through keeps the two in step.
        timeToBlockExpire: count > limit ? timeToExpire : 0,
      };
    } catch (error) {
      // Fail open, loudly. The limiter protects the API; it must not become the reason the
      // API is down. During the blip there is effectively no rate limit, which is the
      // documented trade-off — and why this is an error, not a debug line.
      this.logger.error(
        { err: error, throttlerName },
        'Rate-limit storage unreachable — request allowed without counting',
      );
      return { totalHits: 1, timeToExpire: 0, isBlocked: false, timeToBlockExpire: 0 };
    }
  }

  onModuleDestroy(): void {
    this.redis.disconnect();
  }
}
