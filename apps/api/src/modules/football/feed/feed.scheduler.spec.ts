import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type Redis from 'ioredis';

import type { PrismaService } from '@/shared/database/prisma.service';
import { FeedError, type ApiFootballClient } from './api-football.client';
import type { TeamCrestService } from '../crests/team-crest.service';
import type { PlayerPhotoService } from '../player-photos/player-photo.service';
import type { PlayerProfileService } from '../player-profiles/player-profile.service';
import type { FeedImportService } from './feed-import.service';
import { FootballFeedScheduler } from './feed.scheduler';

/**
 * The scheduler's promises: the provider is asked once however many API instances are
 * running, a refusal that retrying cannot fix stops every instance asking, and a low budget
 * is spent on the match in progress before anything else.
 */

/** Just enough of Redis for SET NX with expiry, read back against a clock the test owns. */
class FakeRedis {
  now = 0;
  private readonly store = new Map<string, { value: string; expiresAt: number }>();

  private live(key: string) {
    const entry = this.store.get(key);
    if (entry && entry.expiresAt <= this.now) this.store.delete(key);
    return this.store.get(key);
  }

  set(key: string, value: string, unit: 'PX' | 'EX', ttl: number, nx?: 'NX') {
    if (nx && this.live(key)) return Promise.resolve(null);
    this.store.set(key, { value, expiresAt: this.now + (unit === 'EX' ? ttl * 1000 : ttl) });
    return Promise.resolve('OK');
  }
  get(key: string) {
    return Promise.resolve(this.live(key)?.value ?? null);
  }
  exists(key: string) {
    return Promise.resolve(this.live(key) ? 1 : 0);
  }
  pexpire(key: string, ms: number) {
    const entry = this.live(key);
    if (entry) entry.expiresAt = this.now + ms;
    return Promise.resolve(entry ? 1 : 0);
  }
  /** Only the compare-and-delete the scheduler releases its pass with. */
  eval(_script: string, _keys: number, key: string, token: string) {
    if (this.live(key)?.value !== token) return Promise.resolve(0);
    this.store.delete(key);
    return Promise.resolve(1);
  }
  del(key: string) {
    return Promise.resolve(this.store.delete(key) ? 1 : 0);
  }
  pttl(key: string) {
    const entry = this.live(key);
    return Promise.resolve(entry ? entry.expiresAt - this.now : -2);
  }
}

const NOW = new Date('2026-12-12T18:30:00Z');
const liveMatch = {
  id: 'match-1',
  externalRef: 'api-football:1200001',
  status: 'live',
  kickoffAt: new Date('2026-12-12T18:00:00Z'),
};

const inPlay = { count: 0 };

function setup(remainingToday: number | null = 90) {
  inPlay.count = 0;
  const client = {
    enabled: true,
    fixture: vi
      .fn()
      .mockResolvedValue({ items: [{ fixture: { id: 1200001 } }], remainingToday }),
    teamFixtures: vi.fn().mockResolvedValue({ items: [], remainingToday }),
    standings: vi.fn().mockResolvedValue({ items: [], remainingToday }),
  };
  const importer = {
    importMatchDetail: vi.fn().mockResolvedValue({
      skipped: false,
      status: 'live',
      eventsAdded: 0,
      eventsRetracted: 0,
    }),
    importFixtures: vi
      .fn()
      .mockResolvedValue({ created: 0, updated: 0, unchanged: 0, skipped: 0 }),
    importStandings: vi.fn().mockResolvedValue({ rows: 0, formOrder: 'oldest-first' }),
  };
  const prisma = {
    match: {
      // The backfill query asks for matches with no events; there are none to fill.
      findMany: vi.fn((args: { where: { events?: unknown } }) =>
        Promise.resolve(args.where.events ? [] : [liveMatch]),
      ),
      // A match in play (the crest pass asks by status) only when a test says so; the other
      // counts — near a match, just played — answer 1, which keeps backfill out of the way.
      count: vi.fn((args: { where: { status?: { in?: string[] } } }) =>
        Promise.resolve(args.where.status?.in ? inPlay.count : 1),
      ),
    },
  };
  const crests = {
    hostPending: vi.fn().mockResolvedValue({ hosted: 0, failed: 0, cleared: 0 }),
  };
  const make = (withCrests = false) =>
    new FootballFeedScheduler(
      prisma as unknown as PrismaService,
      client as unknown as ApiFootballClient,
      importer as unknown as FeedImportService,
      withCrests ? (crests as unknown as TeamCrestService) : undefined,
    );
  return { client, importer, prisma, crests, make };
}

describe('FootballFeedScheduler', () => {
  beforeEach(() => {
    vi.stubEnv('DATABASE_URL', 'postgresql://u:p@localhost:5433/db');
    vi.stubEnv('REDIS_URL', 'redis://localhost:6380');
    vi.stubEnv('JWT_SECRET', 'x'.repeat(48));
    vi.stubEnv('S3_ACCESS_KEY', 'key');
    vi.stubEnv('S3_SECRET_KEY', 'secret');
    vi.stubEnv('FOOTBALL_LIVE_POLL_SECONDS', '90');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('asks the provider once between all instances, and again only after the interval', async () => {
    const { client, make } = setup();
    const redis = new FakeRedis();
    const [a, b] = [make(), make()];

    await a.runOnce(NOW, redis as unknown as Redis);
    await b.runOnce(NOW, redis as unknown as Redis);
    expect(client.fixture).toHaveBeenCalledTimes(1);
    expect(client.teamFixtures).toHaveBeenCalledTimes(1);
    expect(client.standings).toHaveBeenCalledTimes(1);

    redis.now += 60_000;
    await b.runOnce(NOW, redis as unknown as Redis);
    expect(client.fixture).toHaveBeenCalledTimes(1);

    redis.now += 31_000;
    await b.runOnce(NOW, redis as unknown as Redis);
    expect(client.fixture).toHaveBeenCalledTimes(2);
    // Fixtures and the table are six-hourly, not every 90 seconds.
    expect(client.teamFixtures).toHaveBeenCalledTimes(1);
  });

  it('stops every instance asking when the plan does not cover the request', async () => {
    const { client, make } = setup();
    client.fixture.mockRejectedValue(new FeedError('plan', 'plan: not this season'));
    const redis = new FakeRedis();

    await make().runOnce(NOW, redis as unknown as Redis);
    expect(await redis.get('football-feed:paused')).toBe('plan');

    redis.now += 60 * 60 * 1000;
    await make().runOnce(NOW, redis as unknown as Redis);
    expect(client.fixture).toHaveBeenCalledTimes(1);
  });

  it('retries a provider blip within minutes, not at the next six-hourly run', async () => {
    const { client, make } = setup();
    client.teamFixtures.mockRejectedValueOnce(new FeedError('transient', 'timeout'));
    const redis = new FakeRedis();

    await make().runOnce(NOW, redis as unknown as Redis);
    expect(await redis.pttl('football-feed:fixtures')).toBe(15 * 60 * 1000);
  });

  it('spends a low budget on the match in progress and nothing else', async () => {
    const { client, make } = setup(5);
    const redis = new FakeRedis();
    await redis.set('football-feed:remaining', '5', 'EX', 3600);

    await make().runOnce(NOW, redis as unknown as Redis);
    expect(client.fixture).toHaveBeenCalledTimes(1);
    expect(client.teamFixtures).not.toHaveBeenCalled();
    expect(client.standings).not.toHaveBeenCalled();
  });

  it('lets only one instance run a pass at a time', async () => {
    const { client, make } = setup();
    const redis = new FakeRedis();
    // Another instance is part-way through a pass.
    await redis.set('football-feed:pass', 'someone-else', 'PX', 120_000, 'NX');

    await make().runOnce(NOW, redis as unknown as Redis);
    expect(client.fixture).not.toHaveBeenCalled();

    // Its pass ended; this one runs, and gives the pass back when done.
    await redis.eval('', 1, 'football-feed:pass', 'someone-else');
    await make().runOnce(NOW, redis as unknown as Redis);
    expect(client.fixture).toHaveBeenCalledTimes(1);
    expect(await redis.exists('football-feed:pass')).toBe(0);
  });

  it('does nothing at all without Redis to coordinate through', async () => {
    const { client, make } = setup();
    await make().runOnce(NOW, undefined);
    expect(client.fixture).not.toHaveBeenCalled();
  });
  describe('lineups stored before the feed kept places on the pitch', () => {
    it('are read once more, once each, on a day without a match', async () => {
      const { client, importer, prisma, make } = setup(7_000);
      client.fixture.mockResolvedValue({
        items: [{ fixture: { id: 1100001 } }],
        remainingToday: 6_999,
      });
      const legacy = {
        id: 'old-1',
        externalRef: 'api-football:1100001',
        status: 'finished',
        kickoffAt: new Date('2026-11-28T17:00:00Z'),
      };
      prisma.match.findMany.mockImplementation((args: { where: { events?: unknown } }) =>
        Promise.resolve(
          // Only the re-read asks for lineups with starters missing their places.
          (args.where as { lineup?: unknown }).lineup && !args.where.events ? [legacy] : [],
        ),
      );
      // Nothing near a match today, so the backfill may run.
      prisma.match.count.mockResolvedValue(0);
      const redis = new FakeRedis();

      await make().runOnce(NOW, redis as unknown as Redis);
      expect(client.fixture).toHaveBeenCalledWith(1100001);
      expect(importer.importMatchDetail).toHaveBeenCalledWith(
        'old-1',
        { fixture: { id: 1100001 } },
        { clubTeamId: expect.any(Number) as number },
      );

      // The next fixtures run, six hours on: claimed for the year, so not asked again.
      redis.now += 6 * 3600_000 + 1;
      await make().runOnce(NOW, redis as unknown as Redis);
      expect(client.teamFixtures).toHaveBeenCalledTimes(2);
      expect(client.fixture).toHaveBeenCalledTimes(1);
    });

    it('are asked about again on the next run when the read fails', async () => {
      const { client, prisma, make } = setup(7_000);
      client.fixture.mockRejectedValueOnce(new FeedError('transient', 'timeout'));
      const legacy = {
        id: 'old-1',
        externalRef: 'api-football:1100001',
        status: 'finished',
        kickoffAt: new Date('2026-11-28T17:00:00Z'),
      };
      prisma.match.findMany.mockImplementation((args: { where: { events?: unknown } }) =>
        Promise.resolve(
          (args.where as { lineup?: unknown }).lineup && !args.where.events ? [legacy] : [],
        ),
      );
      prisma.match.count.mockResolvedValue(0);
      const redis = new FakeRedis();

      await make().runOnce(NOW, redis as unknown as Redis);
      expect(await redis.exists('football-feed:backfill:grid:old-1')).toBe(0);

      // The failed run is retried in a quarter of an hour, and reads the match then.
      redis.now += 15 * 60_000 + 1;
      await make().runOnce(NOW, redis as unknown as Redis);
      expect(client.fixture).toHaveBeenCalledTimes(2);
      expect(await redis.exists('football-feed:backfill:grid:old-1')).toBe(1);
    });
  });

  describe("lineup players' nationalities", () => {
    function withProfiles(remainingToday: number | null) {
      const base = setup(remainingToday);
      const profiles = {
        syncPending: vi.fn().mockResolvedValue({
          teams: 1,
          requests: 2,
          stored: 30,
          unlisted: 0,
          remaining: 6_990,
          more: false,
        }),
      };
      const make = () =>
        new FootballFeedScheduler(
          base.prisma as unknown as PrismaService,
          base.client as unknown as ApiFootballClient,
          base.importer as unknown as FeedImportService,
          undefined,
          undefined,
          profiles as unknown as PlayerProfileService,
        );
      return { ...base, profiles, make };
    }

    it('are read inside the pass, eight teams a run when the plan has requests to spare', async () => {
      const { profiles, make } = withProfiles(7_000);
      const redis = new FakeRedis();

      await make().runOnce(NOW, redis as unknown as Redis);
      expect(profiles.syncPending).toHaveBeenCalledWith(
        expect.objectContaining({ teams: 8, lookups: 30, now: NOW, fallbackSeason: 2026 }),
      );
      // What the provider said is left is what the next task sees.
      expect(await redis.get('football-feed:remaining')).toBe('6990');

      // A database query every ten minutes, between all instances.
      await make().runOnce(NOW, redis as unknown as Redis);
      expect(profiles.syncPending).toHaveBeenCalledTimes(1);
      redis.now += 10 * 60_000 + 1;
      await make().runOnce(NOW, redis as unknown as Redis);
      expect(profiles.syncPending).toHaveBeenCalledTimes(2);
    });

    it('read one team a run on a tight allowance, and none below the reserve', async () => {
      const tight = withProfiles(90);
      await tight.make().runOnce(NOW, new FakeRedis() as unknown as Redis);
      expect(tight.profiles.syncPending).toHaveBeenCalledWith(
        expect.objectContaining({ teams: 1, lookups: 2 }),
      );

      const spent = withProfiles(20);
      await spent.make().runOnce(NOW, new FakeRedis() as unknown as Redis);
      expect(spent.profiles.syncPending).not.toHaveBeenCalled();
    });

    it("wait for the end of the club's match", async () => {
      const { profiles, make } = withProfiles(7_000);
      inPlay.count = 1;
      await make().runOnce(NOW, new FakeRedis() as unknown as Redis);
      expect(profiles.syncPending).not.toHaveBeenCalled();
    });

    it('come back within a minute while teams are still waiting', async () => {
      const { profiles, make } = withProfiles(7_000);
      profiles.syncPending.mockResolvedValueOnce({
        teams: 8,
        requests: 20,
        stored: 240,
        unlisted: 3,
        remaining: 6_980,
        more: true,
      });
      const redis = new FakeRedis();
      await make().runOnce(NOW, redis as unknown as Redis);
      expect(await redis.pttl('football-feed:player-profiles')).toBe(60_000);
    });

    it('are paused with the rest of the feed when the provider refuses', async () => {
      const { profiles, make } = withProfiles(7_000);
      profiles.syncPending.mockRejectedValueOnce(new FeedError('quota', 'requests: limit'));
      const redis = new FakeRedis();
      await make().runOnce(NOW, redis as unknown as Redis);
      expect(await redis.get('football-feed:paused')).toBe('quota');
    });
  });

  describe('lineup photos', () => {
    function withPhotos() {
      const base = setup();
      const photos = {
        busy: false,
        hostPending: vi.fn().mockResolvedValue({ hosted: 0, none: 0, failed: 0 }),
      };
      const make = () =>
        new FootballFeedScheduler(
          base.prisma as unknown as PrismaService,
          base.client as unknown as ApiFootballClient,
          base.importer as unknown as FeedImportService,
          undefined,
          photos as unknown as PlayerPhotoService,
        );
      return { ...base, photos, make };
    }

    it("are swept by one instance, every half hour, at no cost to the day's requests", async () => {
      const { client, photos, make } = withPhotos();
      const redis = new FakeRedis();
      await redis.set('football-feed:paused', 'quota', 'PX', 3600_000);

      await make().runOnce(NOW, redis as unknown as Redis);
      await make().runOnce(NOW, redis as unknown as Redis);
      expect(photos.hostPending).toHaveBeenCalledTimes(1);
      expect(client.fixture).not.toHaveBeenCalled();

      redis.now += 31 * 60_000;
      await make().runOnce(NOW, redis as unknown as Redis);
      expect(photos.hostPending).toHaveBeenCalledTimes(2);
    });

    it("stand aside while the importer is copying a lineup's photos, and look again soon", async () => {
      const { photos, make } = withPhotos();
      const redis = new FakeRedis();
      photos.busy = true;

      await make().runOnce(NOW, redis as unknown as Redis);
      expect(photos.hostPending).not.toHaveBeenCalled();
      expect(await redis.pttl('football-feed:player-photos')).toBe(2 * 60_000);

      photos.busy = false;
      redis.now += 2 * 60_000 + 1;
      await make().runOnce(NOW, redis as unknown as Redis);
      expect(photos.hostPending).toHaveBeenCalledTimes(1);
    });

    it("wait for the end of the club's match", async () => {
      const { photos, make } = withPhotos();
      const redis = new FakeRedis();
      inPlay.count = 1;
      await make().runOnce(NOW, redis as unknown as Redis);
      expect(photos.hostPending).not.toHaveBeenCalled();
    });

    it('come round again soon when a sweep was full or something failed', async () => {
      const { photos, make } = withPhotos();
      const redis = new FakeRedis();
      photos.hostPending.mockResolvedValueOnce({ hosted: 60, none: 0, failed: 0 });
      await make().runOnce(NOW, redis as unknown as Redis);
      expect(await redis.pttl('football-feed:player-photos')).toBe(2 * 60_000);
    });
  });

  describe('team crests', () => {
    it('are moved by one instance, every half hour, and straight after a fixtures sync', async () => {
      const { crests, make } = setup();
      const redis = new FakeRedis();
      const [a, b] = [make(true), make(true)];

      await a.runOnce(NOW, redis as unknown as Redis);
      await b.runOnce(NOW, redis as unknown as Redis);
      expect(crests.hostPending).toHaveBeenCalledTimes(1);

      redis.now += 10 * 60_000;
      await b.runOnce(NOW, redis as unknown as Redis);
      expect(crests.hostPending).toHaveBeenCalledTimes(1);

      redis.now += 21 * 60_000;
      await b.runOnce(NOW, redis as unknown as Redis);
      expect(crests.hostPending).toHaveBeenCalledTimes(2);

      // The next fixtures sync re-arms the pass, so new teams get their crests at once.
      redis.now += 6 * 3600_000 - 31 * 60_000 + 1;
      await redis.set('football-feed:crests', 'held', 'PX', 30 * 60_000);
      await a.runOnce(NOW, redis as unknown as Redis);
      expect(crests.hostPending).toHaveBeenCalledTimes(3);
    });

    it('cost no provider requests and carry on while the provider is paused', async () => {
      const { client, crests, make } = setup();
      const redis = new FakeRedis();
      await redis.set('football-feed:paused', 'quota', 'PX', 3600_000);

      await make(true).runOnce(NOW, redis as unknown as Redis);
      expect(crests.hostPending).toHaveBeenCalledTimes(1);
      expect(client.fixture).not.toHaveBeenCalled();
      expect(client.teamFixtures).not.toHaveBeenCalled();
      expect(client.standings).not.toHaveBeenCalled();
    });

    it("wait for the end of the club's match, and are retried sooner after a failure", async () => {
      const { crests, make } = setup();
      const redis = new FakeRedis();
      inPlay.count = 1;

      await make(true).runOnce(NOW, redis as unknown as Redis);
      expect(crests.hostPending).not.toHaveBeenCalled();

      inPlay.count = 0;
      redis.now += 16 * 60_000;
      crests.hostPending.mockResolvedValueOnce({ hosted: 0, failed: 2, cleared: 0 });
      await make(true).runOnce(NOW, redis as unknown as Redis);
      expect(crests.hostPending).toHaveBeenCalledTimes(1);

      redis.now += 16 * 60_000;
      await make(true).runOnce(NOW, redis as unknown as Redis);
      expect(crests.hostPending).toHaveBeenCalledTimes(2);
    });
  });
});
