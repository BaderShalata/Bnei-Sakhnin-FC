import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Logger } from '@nestjs/common';
import type Redis from 'ioredis';

import { PermissionResolverService } from './permission-resolver.service';
import type { PrismaService } from '@/shared/database/prisma.service';

/**
 * What happens to a revocation when the cache will not cooperate.
 *
 * `invalidate()` caught the failure, logged a warning and returned normally, so a
 * revocation reported success while the stale entry carried on authorising the account for
 * the rest of its 60-second TTL. Confirmed against the running stack before this existed:
 * roles deleted, cache entry left in place, and a user with **zero roles** kept getting 200
 * from an endpoint behind `audit.read` until the entry expired.
 *
 * That is the exact outcome the design exists to prevent — permissions are resolved per
 * request rather than embedded in the token precisely because "a revoked role stays
 * effective until the token expires" was judged unacceptable.
 *
 * The database is the authoritative source, so these assert on *where the answer came
 * from*: a permission set that reflects the current rows rather than the stale ones.
 */
class FakeRedis {
  store = new Map<string, string>();
  failDel = false;
  getCalls = 0;

  get(key: string): Promise<string | null> {
    this.getCalls += 1;
    return Promise.resolve(this.store.get(key) ?? null);
  }

  setex(key: string, _ttl: number, value: string): Promise<'OK'> {
    this.store.set(key, value);
    return Promise.resolve('OK');
  }

  del(key: string): Promise<number> {
    if (this.failDel) return Promise.reject(new Error('Redis is unwell'));
    this.store.delete(key);
    return Promise.resolve(1);
  }

  quit(): Promise<'OK'> {
    return Promise.resolve('OK');
  }
}

const USER = 'user-under-test';

/** Rows as the database currently holds them. Mutated between calls to revoke. */
let rolesInDatabase: string[];

const prisma = {
  userRole: {
    findMany: () =>
      Promise.resolve(
        rolesInDatabase.map((key) => ({
          role: { permissions: [{ permission: { key } }] },
        })),
      ),
  },
} as unknown as PrismaService;

let redis: FakeRedis;
let service: PermissionResolverService;
let loggedErrors: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  rolesInDatabase = ['audit.read'];
  redis = new FakeRedis();
  service = new PermissionResolverService(prisma, redis as unknown as Redis);
  loggedErrors = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
});

describe('when the cache can be invalidated', () => {
  it('serves the new permissions immediately', async () => {
    expect([...(await service.resolve(USER))]).toEqual(['audit.read']);

    rolesInDatabase = [];
    await service.invalidate(USER);

    expect([...(await service.resolve(USER))]).toEqual([]);
  });

  it('still uses the cache for unrelated reads', async () => {
    // The cache has to keep working, or the fix is just "turn the cache off".
    await service.resolve(USER);
    const callsAfterFirst = redis.getCalls;
    rolesInDatabase = ['everything.changed'];

    // Second read comes from the cache, so the database change is not visible yet.
    expect([...(await service.resolve(USER))]).toEqual(['audit.read']);
    expect(redis.getCalls).toBeGreaterThan(callsAfterFirst);
  });
});

describe('when invalidation fails', () => {
  it('does not keep authorising from the entry it could not delete', async () => {
    // The whole point. Before this, the revoked user kept their permissions until the TTL.
    await service.resolve(USER);
    redis.failDel = true;
    rolesInDatabase = [];

    await service.invalidate(USER);

    expect([...(await service.resolve(USER))]).toEqual([]);
  });

  it('leaves the stale entry alone rather than pretending it is gone', async () => {
    // It could not be deleted; claiming otherwise would be the same lie in a new place.
    // It expires on its own, which is what makes the window self-closing.
    await service.resolve(USER);
    redis.failDel = true;

    await service.invalidate(USER);

    expect(redis.store.has(`perms:${USER}`)).toBe(true);
  });

  it('distrusts every user, not only the one being revoked', async () => {
    // A Redis that refused one delete is not a Redis whose other entries can be trusted.
    await service.resolve('someone-else');
    redis.failDel = true;
    await service.invalidate(USER);

    rolesInDatabase = ['a.different.permission'];
    expect([...(await service.resolve('someone-else'))]).toEqual(['a.different.permission']);
  });

  it('stops writing entries it has decided not to read', async () => {
    redis.failDel = true;
    await service.invalidate(USER);
    redis.store.clear();

    await service.resolve(USER);

    expect(redis.store.size).toBe(0);
  });

  it('says so loudly, because the process is now reading permissions from the database', async () => {
    redis.failDel = true;

    await service.invalidate(USER);

    // A silent degradation is how this went unnoticed in the first place.
    expect(loggedErrors).toHaveBeenCalled();
  });

  it('goes back to the cache once the window has passed', async () => {
    // Self-closing: anything that could not be deleted has expired by then, so staying in
    // database-only mode forever would be a permanent cost for a transient fault.
    redis.failDel = true;
    await service.invalidate(USER);
    redis.failDel = false;

    vi.useFakeTimers();
    try {
      vi.setSystemTime(Date.now() + 61_000);
      await service.resolve(USER);
      expect(redis.store.has(`perms:${USER}`)).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});
