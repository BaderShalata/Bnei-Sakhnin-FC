import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type Redis from 'ioredis';

import type { PrismaService } from '@/shared/database/prisma.service';
import type { ClubSiteDatabase } from './club-site-database';
import {
  CLUB_SITE_PASS_KEY,
  CLUB_SITE_PASS_LOCK_MS,
  ClubSiteFeedScheduler,
} from './club-site-feed.scheduler';
import type { ClubSiteImportService } from './club-site-import.service';
import type { ClubSiteSignals, ClubSiteTopic } from './club-site-signals';

/** Just enough of Redis for the scheduler: keys that expire on a clock the test sets. */
class FakeRedis {
  now = 0;
  private readonly keys = new Map<string, { value: string; expiresAt: number }>();

  private live(key: string) {
    const entry = this.keys.get(key);
    if (entry && entry.expiresAt <= this.now) this.keys.delete(key);
    return this.keys.get(key);
  }

  set(key: string, value: string, ...args: (string | number)[]): Promise<'OK' | null> {
    let ttl = Number.POSITIVE_INFINITY;
    let onlyIfAbsent = false;
    for (let i = 0; i < args.length; i += 1) {
      if (args[i] === 'PX') ttl = Number(args[++i]);
      else if (args[i] === 'NX') onlyIfAbsent = true;
    }
    if (onlyIfAbsent && this.live(key)) return Promise.resolve(null);
    this.keys.set(key, { value, expiresAt: this.now + ttl });
    return Promise.resolve('OK');
  }

  get(key: string): Promise<string | null> {
    return Promise.resolve(this.live(key)?.value ?? null);
  }

  exists(key: string): Promise<number> {
    return Promise.resolve(this.live(key) ? 1 : 0);
  }

  del(key: string): Promise<number> {
    return Promise.resolve(this.keys.delete(key) ? 1 : 0);
  }

  pexpire(key: string, ms: number): Promise<number> {
    const entry = this.live(key);
    if (entry) entry.expiresAt = this.now + ms;
    return Promise.resolve(entry ? 1 : 0);
  }

  /** The pass lock's release: delete the key if it still holds the token. */
  eval(_script: string, _keys: number, key: string, token: string): Promise<number> {
    if (this.live(key)?.value !== token) return Promise.resolve(0);
    this.keys.delete(key);
    return Promise.resolve(1);
  }
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const T0 = Date.UTC(2026, 11, 13, 12, 0, 0);

const nothingChanged = {
  season: '2026/27',
  created: 0,
  updated: 0,
  unchanged: 0,
  skipped: 0,
  standings: 0,
  lineups: 0,
  stats: 0,
};

function setUp(options: { near?: boolean; told?: boolean } = {}) {
  const state = { near: options.near ?? false, told: options.told ?? false };
  const redis = new FakeRedis();
  const importer = {
    syncMatches: vi.fn().mockResolvedValue(nothingChanged),
    syncHighlights: vi.fn().mockResolvedValue({
      created: 0,
      updated: 0,
      unpublished: 0,
      thumbnails: 0,
      skipped: 0,
    }),
    syncNews: vi.fn().mockResolvedValue({
      created: 0,
      updated: 0,
      unpublished: 0,
      covers: 0,
      skipped: 0,
    }),
    syncPlayers: vi.fn().mockResolvedValue({
      created: 0,
      updated: 0,
      deactivated: 0,
      photos: 0,
      skipped: 0,
    }),
  };
  const scheduler = new ClubSiteFeedScheduler(
    {
      match: { count: vi.fn(() => Promise.resolve(state.near ? 1 : 0)) },
    } as unknown as PrismaService,
    { enabled: true } as ClubSiteDatabase,
    importer as unknown as ClubSiteImportService,
    { heardWithin: vi.fn(() => state.told) } as unknown as ClubSiteSignals,
  );
  const asRedis = redis as unknown as Redis;
  /** A pass `ms` after T0. */
  const passAt = async (ms: number) => {
    redis.now = T0 + ms;
    await scheduler.runOnce(new Date(T0 + ms), asRedis);
  };
  const signal = (topic: ClubSiteTopic) => scheduler.signalled(topic, asRedis);
  return { state, redis, importer, scheduler, passAt, signal };
}

/**
 * When the feed reads the club website: on its schedule, and at once when the website says it
 * changed something.
 */
describe('ClubSiteFeedScheduler', () => {
  beforeAll(() => {
    vi.stubEnv('DATABASE_URL', 'postgresql://u:p@localhost:5433/db');
    vi.stubEnv('REDIS_URL', 'redis://localhost:6380');
    vi.stubEnv('JWT_SECRET', 'x'.repeat(48));
    vi.stubEnv('S3_ACCESS_KEY', 'key');
    vi.stubEnv('S3_SECRET_KEY', 'secret');
  });
  afterAll(() => {
    vi.unstubAllEnvs();
  });

  let feed: ReturnType<typeof setUp>;
  beforeEach(() => {
    feed = setUp();
  });

  it('leaves the pass to whoever holds it, another instance or a test run, until it runs out', async () => {
    // The integration tests hold this key while they import into a development database.
    feed.redis.now = T0;
    await feed.redis.set(
      CLUB_SITE_PASS_KEY,
      'an integration test',
      'PX',
      CLUB_SITE_PASS_LOCK_MS,
    );

    await feed.passAt(0);
    await feed.passAt(CLUB_SITE_PASS_LOCK_MS - 1);
    expect(feed.importer.syncMatches).not.toHaveBeenCalled();
    expect(await feed.redis.get(CLUB_SITE_PASS_KEY)).toBe('an integration test');

    await feed.passAt(CLUB_SITE_PASS_LOCK_MS);
    expect(feed.importer.syncMatches).toHaveBeenCalledTimes(1);
  });

  it('reads the matches when their interval is up, and not before', async () => {
    await feed.passAt(0);
    await feed.passAt(10 * SECOND);
    expect(feed.importer.syncMatches).toHaveBeenCalledTimes(1);

    await feed.passAt(5 * MINUTE);
    expect(feed.importer.syncMatches).toHaveBeenCalledTimes(2);
  });

  it('reads at once what the website signalled, however recent the last read', async () => {
    await feed.passAt(0);
    feed.redis.now = T0 + 2 * SECOND;
    await feed.signal('matches');
    await feed.passAt(3 * SECOND);

    expect(feed.importer.syncMatches).toHaveBeenCalledTimes(2);
    expect(await feed.redis.exists('club-site-feed:changed:matches')).toBe(0);
  });

  it('reads signalled changes at most every 10 seconds, and the one in between right after', async () => {
    await feed.passAt(0);
    await feed.signal('matches');
    await feed.passAt(1 * SECOND);
    expect(feed.importer.syncMatches).toHaveBeenCalledTimes(2);

    await feed.signal('matches');
    await feed.passAt(4 * SECOND);
    expect(feed.importer.syncMatches).toHaveBeenCalledTimes(2);

    await feed.passAt(11 * SECOND);
    expect(feed.importer.syncMatches).toHaveBeenCalledTimes(3);
  });

  it('keeps a signal that arrives during a read for the next one', async () => {
    feed.importer.syncMatches.mockImplementationOnce(async () => {
      await feed.signal('matches');
      return nothingChanged;
    });

    await feed.passAt(0);

    expect(await feed.redis.exists('club-site-feed:changed:matches')).toBe(1);
  });

  it('reads the highlights on their own signal, and the matches only on theirs', async () => {
    await feed.passAt(0);
    await feed.signal('highlights');
    await feed.passAt(2 * SECOND);

    expect(feed.importer.syncHighlights).toHaveBeenCalledTimes(2);
    expect(feed.importer.syncMatches).toHaveBeenCalledTimes(1);
  });

  it('reads the news on its own signal, and every 10 minutes without one', async () => {
    await feed.passAt(0);
    expect(feed.importer.syncNews).toHaveBeenCalledTimes(1);

    await feed.signal('news');
    await feed.passAt(2 * SECOND);
    expect(feed.importer.syncNews).toHaveBeenCalledTimes(2);
    expect(feed.importer.syncHighlights).toHaveBeenCalledTimes(1);
    expect(feed.importer.syncMatches).toHaveBeenCalledTimes(1);

    await feed.passAt(2 * SECOND + 10 * MINUTE - 1);
    expect(feed.importer.syncNews).toHaveBeenCalledTimes(2);
    await feed.passAt(2 * SECOND + 10 * MINUTE);
    expect(feed.importer.syncNews).toHaveBeenCalledTimes(3);
  });

  it('reads the squad on its own signal, and every 10 minutes without one', async () => {
    await feed.passAt(0);
    expect(feed.importer.syncPlayers).toHaveBeenCalledTimes(1);

    await feed.signal('players');
    await feed.passAt(2 * SECOND);
    expect(feed.importer.syncPlayers).toHaveBeenCalledTimes(2);
    expect(feed.importer.syncNews).toHaveBeenCalledTimes(1);
    expect(feed.importer.syncMatches).toHaveBeenCalledTimes(1);

    await feed.passAt(2 * SECOND + 10 * MINUTE - 1);
    expect(feed.importer.syncPlayers).toHaveBeenCalledTimes(2);
    await feed.passAt(2 * SECOND + 10 * MINUTE);
    expect(feed.importer.syncPlayers).toHaveBeenCalledTimes(3);
  });

  it('tries the squad again a minute after a failed read', async () => {
    feed.importer.syncPlayers.mockRejectedValueOnce(new Error('tunnel down'));
    await feed.passAt(0);
    await feed.passAt(MINUTE - 1);
    expect(feed.importer.syncPlayers).toHaveBeenCalledTimes(1);
    await feed.passAt(MINUTE);
    expect(feed.importer.syncPlayers).toHaveBeenCalledTimes(2);
  });

  it("polls only as a safety net while the website's signals arrive", async () => {
    feed.state.told = true;
    await feed.passAt(0);
    await feed.passAt(6 * MINUTE);
    expect(feed.importer.syncMatches).toHaveBeenCalledTimes(1);

    await feed.passAt(15 * MINUTE);
    expect(feed.importer.syncMatches).toHaveBeenCalledTimes(2);
  });

  it('goes back to polling as soon as the signals stop, without waiting out the longer interval', async () => {
    feed.state.told = true;
    await feed.passAt(0);

    feed.state.told = false;
    await feed.passAt(5 * MINUTE);

    expect(feed.importer.syncMatches).toHaveBeenCalledTimes(2);
  });

  it('polls every 30 seconds once a club match is near, whatever the last interval was', async () => {
    await feed.passAt(0);
    feed.state.near = true;
    await feed.passAt(30 * SECOND);
    await feed.passAt(60 * SECOND);

    expect(feed.importer.syncMatches).toHaveBeenCalledTimes(3);
  });
});
