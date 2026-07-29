import { Injectable, Logger, Optional } from '@nestjs/common';
import Redis from 'ioredis';

import { PrismaService } from '@/shared/database/prisma.service';
import { loadEnv } from '@/config/env';
import type { Permission } from './permissions';

/**
 * Resolves a user's effective permissions.
 *
 * Permissions are resolved per request rather than embedded in the access token. The
 * alternative — putting them in the JWT — means a revoked role stays effective until the
 * token expires, which is unacceptable for actions like refunds and role grants.
 *
 * The database lookup is cached in Redis for 60 seconds to keep that affordable. The TTL
 * is a backstop, not the mechanism: `invalidate()` is called explicitly whenever a role is
 * granted or revoked, so the normal case is immediate.
 *
 * Expired role grants (`user_roles.expires_at`) are filtered here, so temporary elevation
 * lapses without anyone remembering to remove it.
 */
@Injectable()
export class PermissionResolverService {
  private readonly logger = new Logger(PermissionResolverService.name);
  private readonly redis: Redis;
  private readonly ttlSeconds = 60;

  /**
   * Epoch milliseconds until which the cache must not be read.
   *
   * Set when an invalidation fails. See `invalidate()` — the short version is that a cache
   * we could not delete from is a cache we cannot trust, and the only safe thing to do with
   * an untrustworthy answer about permissions is not to use it.
   */
  private cacheDistrustedUntil = 0;

  constructor(
    private readonly prisma: PrismaService,
    // Injectable so the failure paths can be tested. `@Optional()` is load-bearing: without
    // it Nest treats the parameter as a dependency, finds no `Redis` provider, and refuses
    // to start the whole application. A TypeScript `?` means nothing to the DI container —
    // the decorator is the only thing that tells it this may be absent.
    @Optional() redis?: Redis,
  ) {
    if (redis) {
      this.redis = redis;
      return;
    }
    // `loadEnv()` only on the path that actually needs a connection string. Calling it
    // unconditionally made the class impossible to construct without a full environment,
    // which is the reason its failure paths had never been tested.
    const env = loadEnv();
    this.redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 2, lazyConnect: true });
    this.redis.connect().catch((err: unknown) => {
      // A cache that is down must degrade to direct database reads, never to an outage
      // and never to "allow everything".
      this.logger.error({ err }, 'Redis unavailable — permission cache disabled');
    });
  }

  private key(userId: string): string {
    return `perms:${userId}`;
  }

  async resolve(userId: string): Promise<Set<Permission>> {
    const cached = await this.readCache(userId);
    if (cached) return cached;

    const permissions = await this.readDatabase(userId);
    await this.writeCache(userId, permissions);
    return permissions;
  }

  private async readCache(userId: string): Promise<Set<Permission> | null> {
    // Returning null sends the caller to the database, which is the authoritative source.
    // Slower, and correct.
    if (Date.now() < this.cacheDistrustedUntil) return null;
    try {
      const raw = await this.redis.get(this.key(userId));
      if (!raw) return null;
      return new Set(JSON.parse(raw) as Permission[]);
    } catch {
      return null; // fall through to the database
    }
  }

  private async writeCache(userId: string, permissions: Set<Permission>): Promise<void> {
    // No point adding entries to a cache we have already decided not to read, and every
    // one written now is another that would have to be deleted later.
    if (Date.now() < this.cacheDistrustedUntil) return;
    try {
      await this.redis.setex(
        this.key(userId),
        this.ttlSeconds,
        JSON.stringify([...permissions]),
      );
    } catch {
      // Caching is an optimisation; failing to cache is not an error worth surfacing.
    }
  }

  private async readDatabase(userId: string): Promise<Set<Permission>> {
    const now = new Date();
    const rows = await this.prisma.userRole.findMany({
      where: {
        userId,
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      select: {
        role: {
          select: {
            permissions: { select: { permission: { select: { key: true } } } },
          },
        },
      },
    });

    const permissions = new Set<Permission>();
    for (const row of rows) {
      for (const rp of row.role.permissions) {
        permissions.add(rp.permission.key as Permission);
      }
    }
    return permissions;
  }

  /**
   * Called whenever a role is granted or revoked.
   *
   * The failure path is the interesting one. This used to catch, log a warning and return
   * normally — so a revocation reported success to the operator while the stale entry
   * carried on authorising the account for the rest of its 60-second TTL. Confirmed against
   * the running stack: with the roles deleted and the cache entry left in place, a user
   * with **zero roles** kept getting 200 from an endpoint behind `audit.read`, and only
   * started returning 403 once the entry expired.
   *
   * That is precisely the outcome this whole design exists to avoid. The class comment
   * above rejects putting permissions in the JWT because "a revoked role stays effective
   * until the token expires, which is unacceptable" — and then a Redis hiccup produced the
   * same thing, quietly.
   *
   * So a failed invalidation now disables reads for the length of the TTL. After that any
   * entry we failed to delete has expired on its own, so the window is self-closing. The
   * cost is that every permission check goes to the database for a minute; the alternative
   * is a revoked administrator who is still an administrator.
   *
   * Deliberately not thrown. Making role management fail outright when Redis is unwell
   * would block the operator from revoking anything at all — the exact moment they most
   * need it to work.
   */
  async invalidate(userId: string): Promise<void> {
    try {
      await this.redis.del(this.key(userId));
    } catch (err) {
      this.cacheDistrustedUntil = Date.now() + this.ttlSeconds * 1000;
      // Error, not warning: for the next minute this process is authorising from the
      // database because it cannot trust its own cache, and that is worth seeing.
      this.logger.error(
        { err, userId, distrustedForSeconds: this.ttlSeconds },
        'Could not invalidate permission cache — reading permissions from the database until it expires',
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit().catch(() => undefined);
  }
}
