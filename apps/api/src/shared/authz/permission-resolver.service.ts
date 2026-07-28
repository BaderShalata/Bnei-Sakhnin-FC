import { Injectable, Logger } from '@nestjs/common';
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

  constructor(private readonly prisma: PrismaService) {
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
    try {
      const raw = await this.redis.get(this.key(userId));
      if (!raw) return null;
      return new Set(JSON.parse(raw) as Permission[]);
    } catch {
      return null; // fall through to the database
    }
  }

  private async writeCache(userId: string, permissions: Set<Permission>): Promise<void> {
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

  /** Called whenever a role is granted or revoked. */
  async invalidate(userId: string): Promise<void> {
    try {
      await this.redis.del(this.key(userId));
    } catch (err) {
      this.logger.warn({ err, userId }, 'Failed to invalidate permission cache');
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit().catch(() => undefined);
  }
}
