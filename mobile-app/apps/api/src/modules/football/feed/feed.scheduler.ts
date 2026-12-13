import { Injectable, Logger, OnModuleDestroy, OnModuleInit, Optional } from '@nestjs/common';
import Redis from 'ioredis';

import { loadEnv } from '@/config/env';
import { PrismaService } from '@/shared/database/prisma.service';
import { TeamCrestService } from '../crests/team-crest.service';
import { PlayerPhotoService } from '../player-photos/player-photo.service';
import { PlayerProfileService } from '../player-profiles/player-profile.service';
import { ApiFootballClient, FeedError } from './api-football.client';
import { FeedImportService } from './feed-import.service';
import { FEED_REF_PREFIX, defaultSeason, feedId } from './feed.mapping';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

/**
 * Decides when the backend asks API-Football for what, and makes sure it asks only once.
 *
 * **One fetch, every reader.** This is the only place a request to the provider starts. The
 * result lands in the football tables, and every app, browser tab and admin session reads it
 * from this API's own endpoints, so a thousand supporters following a match cost the
 * provider's quota exactly what one would.
 *
 * **One poller, however many API instances.** Every task is claimed with a Redis key that
 * only one instance can set (`SET NX PX`), and the key's expiry *is* the schedule: an
 * instance may run the task again only once the key has expired. Ten instances during a
 * match-day scale-up still make one request per interval between them, and a restart does
 * not re-fetch what was fetched a minute ago. With Redis unreachable the feed waits rather
 * than letting every instance poll on its own.
 *
 * **The day's budget.** The free plan allows 100 requests a day. What a day costs:
 *
 *   - fixtures: every 6 hours (4)
 *   - the league table: every 6 hours, hourly for the few hours after a club match (~7)
 *   - a club match: every 10 minutes from 45 minutes before kick-off for the lineups (~4),
 *     then every FOOTBALL_LIVE_POLL_SECONDS while it is in play (~77 at 90 seconds)
 *   - filling in a past match's timeline and lineups: two per fixtures run, only on days
 *     without a match, until the season's results are complete
 *   - once per match, re-reading a finished match whose lineups were stored before the feed
 *     kept each starter's place on the pitch, from the same allowance
 *
 * The provider reports what is left with every answer. Below a reserve, everything except
 * the match in progress waits until tomorrow; with nothing left, the feed stops asking until
 * the provider's daily reset rather than spending the evening being refused.
 */
@Injectable()
export class FootballFeedScheduler implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('FootballFeed');
  private readonly env = loadEnv();

  /**
   * How often each instance looks at the schedule. Looking is a Redis read and one indexed
   * query, so it can be frequent; it is what lets a 20-second live interval be 20 seconds
   * rather than whatever the next tick happens to be.
   */
  private static readonly TICK_MS = 5_000;
  /** Longer than any pass takes; only matters if an instance dies holding the pass. */
  private static readonly PASS_LOCK_MS = 2 * MINUTE;
  private static readonly SYNC_MS = 6 * HOUR;
  private static readonly SYNC_AFTER_MATCH_MS = HOUR;
  private static readonly RETRY_MS = 15 * MINUTE;
  private static readonly PREMATCH_POLL_MS = 10 * MINUTE;
  /** Lineups are usually published about an hour before kick-off. */
  private static readonly LINEUP_LEAD_MS = 45 * MINUTE;
  /** Requests kept back for the match in progress. */
  private static readonly RESERVE = 15;
  private static readonly BACKFILL_PER_RUN = 2;
  /** On a plan with requests to spare, a season's earlier matches are filled in at once. */
  private static readonly BACKFILL_PER_RUN_PLENTY = 25;
  private static readonly PLENTY = 1_000;
  /** How often crests still on the provider's URL are looked for. */
  private static readonly CRESTS_MS = 30 * MINUTE;
  /** Downloads stop here, so the next pass is never late for the match in progress. */
  private static readonly CRESTS_BUDGET_MS = 30_000;
  /** How often lineup players without a photo are looked for. */
  private static readonly PHOTOS_MS = 30 * MINUTE;
  /** While the importer is still copying a lineup's photos, the sweep looks again soon. */
  private static readonly PHOTOS_BUSY_MS = 2 * MINUTE;
  private static readonly PHOTOS_BUDGET_MS = 30_000;
  /** A finished match is re-read for its starters' places once, not on every run. */
  private static readonly REGRID_CLAIM_SECONDS = 365 * 24 * 3600;
  /** How often lineup players without a nationality are looked for: a database query. */
  private static readonly PROFILES_MS = 10 * MINUTE;
  /** When teams are still waiting, the next run comes this soon. */
  private static readonly PROFILES_SOON_MS = MINUTE;
  private static readonly PROFILES_BUDGET_MS = 25_000;
  /** Teams read per run: two or three requests each. */
  private static readonly PROFILE_TEAMS_PER_RUN = 1;
  private static readonly PROFILE_TEAMS_PER_RUN_PLENTY = 8;
  /** Players the pages leave out, asked for one by one: a request each. */
  private static readonly PROFILE_LOOKUPS_PER_RUN = 2;
  private static readonly PROFILE_LOOKUPS_PER_RUN_PLENTY = 30;

  private redis: Redis | undefined;
  private timer: NodeJS.Timeout | undefined;
  private firstRun: NodeJS.Timeout | undefined;
  private running = false;
  private stopped = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly client: ApiFootballClient,
    private readonly importer: FeedImportService,
    @Optional() private readonly crests?: TeamCrestService,
    @Optional() private readonly playerPhotos?: PlayerPhotoService,
    @Optional() private readonly playerProfiles?: PlayerProfileService,
  ) {}

  onModuleInit(): void {
    // Not started under test, for the same reason as the outbox relay: a timer that outlives
    // the suite hangs it, and runOnce() is what the tests call.
    if (this.env.NODE_ENV === 'test') return;

    // The club website's data replaces this feed. Both writing the same matches would fight
    // over them, so with the website configured this one stays off whatever the key says.
    if (this.env.CLUB_SITE_DATABASE_URL) {
      this.logger.log(
        'API-Football feed is off: match data comes from the club website (CLUB_SITE_DATABASE_URL).',
      );
      return;
    }

    if (!this.client.enabled) {
      this.logger.log(
        'Live data feed is off (FOOTBALL_API_KEY is not set). Match data comes from the admin match console.',
      );
      return;
    }

    this.redis = new Redis(this.env.REDIS_URL, { maxRetriesPerRequest: 1, lazyConnect: true });
    // Crests are looked at on the first pass after every boot, not up to half an hour later.
    // Instances booting together may both look; hosting the same logo twice is harmless.
    void this.redis.del(this.key('crests')).catch(() => undefined);
    void this.redis.del(this.key('player-photos')).catch(() => undefined);
    void this.redis.del(this.key('player-profiles')).catch(() => undefined);
    this.timer = setInterval(() => void this.tick(), FootballFeedScheduler.TICK_MS);
    // A first pass shortly after boot rather than half a minute later. It costs nothing when
    // another instance, or this one before a restart, has already run the tasks.
    this.firstRun = setTimeout(() => void this.tick(), 5_000);
    this.logger.log(
      `Live data feed on: team ${this.env.FOOTBALL_TEAM_ID}, league ${this.env.FOOTBALL_LEAGUE_ID}, ` +
        `matches in play every ${this.env.FOOTBALL_LIVE_POLL_SECONDS}s`,
    );
  }

  async onModuleDestroy(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
    if (this.firstRun) clearTimeout(this.firstRun);
    await this.redis?.quit().catch(() => this.redis?.disconnect());
  }

  private async tick(): Promise<void> {
    if (this.running || this.stopped) return;
    this.running = true;
    try {
      await this.runOnce(new Date());
    } catch (error) {
      this.logger.error({ err: error }, 'Live data feed pass failed');
    } finally {
      this.running = false;
    }
  }

  /**
   * One pass over every task. Exposed for tests, with Redis and the clock supplied.
   *
   * A pass is exclusive across instances, not just each task. The fixtures run and the table
   * both create a team the first time they meet it, and two instances doing that at once —
   * one importing fixtures while the other imports the table — would both create the same
   * club. Holding the pass for a few seconds costs nothing: the tasks themselves are minutes
   * or hours apart.
   */
  async runOnce(now: Date, redis: Redis | undefined = this.redis): Promise<void> {
    if (!redis) return;
    if (!(await redis.exists(this.key('paused')))) await this.providerPass(now, redis);
    // After the pass and outside it: crests come from the provider's image host, not its API,
    // so a pause has nothing to say about them, and they never hold up the pass.
    await this.syncCrests(now, redis);
    await this.syncPlayerPhotos(now, redis);
  }

  private async providerPass(now: Date, redis: Redis): Promise<void> {
    const token = `${process.pid}:${now.getTime()}:${Math.random()}`;
    const held = await redis.set(
      this.key('pass'),
      token,
      'PX',
      FootballFeedScheduler.PASS_LOCK_MS,
      'NX',
    );
    if (held !== 'OK') return;
    try {
      // The match in progress first: on match day it is the request that matters.
      await this.syncLive(now, redis);
      await this.syncFixtures(now, redis);
      await this.syncStandings(now, redis);
      await this.syncPlayerProfiles(now, redis);
    } finally {
      // Released only if still ours: a pass that overran its lock must not release the
      // next holder's.
      await redis.eval(
        "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) end return 0",
        1,
        this.key('pass'),
        token,
      );
    }
  }

  private season(now: Date): number {
    return this.env.FOOTBALL_SEASON ?? defaultSeason(now);
  }

  private key(name: string): string {
    return `football-feed:${name}`;
  }

  // -------------------------------------------------------------------------

  private async syncLive(now: Date, redis: Redis): Promise<void> {
    const matches = await this.prisma.match.findMany({
      where: {
        externalRef: { startsWith: FEED_REF_PREFIX },
        feedPausedAt: null,
        OR: [
          // Bounded: a match the provider never finished must not be polled for ever. The
          // fixtures run corrects its status from the season list.
          {
            status: { in: ['live', 'half_time'] },
            kickoffAt: { gte: new Date(now.getTime() - 5 * HOUR) },
          },
          {
            status: 'scheduled',
            kickoffAt: {
              gte: new Date(now.getTime() - 3 * HOUR),
              lte: new Date(now.getTime() + FootballFeedScheduler.LINEUP_LEAD_MS),
            },
          },
        ],
      },
      select: { id: true, externalRef: true, status: true, kickoffAt: true },
    });

    for (const match of matches) {
      const fixtureId = feedId(match.externalRef);
      if (!fixtureId) continue;
      const inPlay = match.status !== 'scheduled' || match.kickoffAt <= now;
      const interval = inPlay
        ? this.env.FOOTBALL_LIVE_POLL_SECONDS * 1000
        : FootballFeedScheduler.PREMATCH_POLL_MS;

      await this.task(redis, `match:${match.id}`, interval, interval, async () => {
        const res = await this.client.fixture(fixtureId);
        const fixture = res.items[0];
        if (fixture) {
          const result = await this.importer.importMatchDetail(match.id, fixture, {
            clubTeamId: this.env.FOOTBALL_TEAM_ID,
          });
          if (result.eventsAdded || result.eventsRetracted || result.status !== match.status) {
            this.logger.log(
              { matchId: match.id, ...result },
              'Match updated from the live data feed',
            );
          }
          if (result.status === 'finished' && match.status !== 'finished') {
            // Bring the table forward: the next refresh is due within half an hour of the
            // whistle instead of whenever the six-hourly one comes round.
            const left = await redis.pttl(this.key('standings'));
            if (left > 30 * MINUTE) await redis.pexpire(this.key('standings'), 30 * MINUTE);
          }
        }
        return res.remainingToday;
      });
    }
  }

  private async syncFixtures(now: Date, redis: Redis): Promise<void> {
    if (await this.lowOnRequests(redis)) return;
    const season = this.season(now);

    await this.task(
      redis,
      'fixtures',
      FootballFeedScheduler.SYNC_MS,
      FootballFeedScheduler.RETRY_MS,
      async () => {
        const res = await this.client.teamFixtures(this.env.FOOTBALL_TEAM_ID, season);
        const summary = await this.importer.importFixtures(res.items, {
          leagueId: this.env.FOOTBALL_LEAGUE_ID,
          clubTeamId: this.env.FOOTBALL_TEAM_ID,
          season,
        });
        this.logger.log({ season, ...summary }, 'Fixtures synced from the live data feed');
        // The crest pass runs right after this one, not up to half an hour later; so does the
        // photo sweep, for the lineups the backfill below stores.
        if (this.crests) await redis.del(this.key('crests'));
        if (this.playerPhotos) await redis.del(this.key('player-photos'));
        // And the players' nationalities, later in this same pass.
        if (this.playerProfiles) await redis.del(this.key('player-profiles'));
        if (res.items.length === 0) {
          this.logger.warn(
            { season },
            'The live data feed has no fixtures for this season yet. Set FOOTBALL_SEASON if the provider names it differently.',
          );
        }
        const backfilled = await this.backfill(now, redis, res.remainingToday);
        return backfilled ?? res.remainingToday;
      },
    );
  }

  /**
   * Timelines, lineups and statistics for finished matches that only have a score — the
   * season's earlier results, when the feed is switched on part-way through it. A couple per
   * run on a tight daily allowance, the whole backlog when the plan has requests to spare
   * (the provider reports what is left); never near a match, and never twice for one match.
   */
  private async backfill(
    now: Date,
    redis: Redis,
    remaining: number | null,
  ): Promise<number | null> {
    if (remaining !== null && remaining < FootballFeedScheduler.RESERVE * 2) return null;

    const busy = await this.prisma.match.count({
      where: {
        externalRef: { startsWith: FEED_REF_PREFIX },
        OR: [
          { status: { in: ['live', 'half_time'] } },
          {
            kickoffAt: {
              gte: new Date(now.getTime() - 4 * HOUR),
              lte: new Date(now.getTime() + 12 * HOUR),
            },
          },
        ],
      },
    });
    if (busy > 0) return null;

    const perRun =
      remaining !== null && remaining >= FootballFeedScheduler.PLENTY
        ? FootballFeedScheduler.BACKFILL_PER_RUN_PLENTY
        : FootballFeedScheduler.BACKFILL_PER_RUN;
    const candidates = await this.prisma.match.findMany({
      where: {
        externalRef: { startsWith: FEED_REF_PREFIX },
        feedPausedAt: null,
        status: 'finished',
        events: { none: {} },
        lineup: { none: {} },
      },
      orderBy: { kickoffAt: 'desc' },
      take: perRun * 2,
      select: { id: true, externalRef: true },
    });

    // Lineups stored before the feed kept each starter's place on the pitch and the player's
    // id: their rows have neither. Read once more, so the app can stand them on a pitch.
    const regrid = await this.prisma.match.findMany({
      where: {
        externalRef: { startsWith: FEED_REF_PREFIX },
        feedPausedAt: null,
        status: 'finished',
        lineup: { some: { isStarting: true, grid: null, externalRef: null } },
      },
      orderBy: { kickoffAt: 'desc' },
      take: perRun * 2,
      select: { id: true, externalRef: true },
    });

    let done = 0;
    let left = remaining;
    // Well inside the pass lock, however slow the provider is today.
    const deadline = Date.now() + FootballFeedScheduler.PASS_LOCK_MS / 2;
    const work = [
      // Remembered for a month, so a match the provider has no detail for is asked about
      // once rather than on every run.
      ...candidates.map((m) => ({ ...m, claim: `backfill:${m.id}`, ttl: 30 * 24 * 3600 })),
      // Once a year at most: a match the provider has no grid for stays without one.
      ...regrid.map((m) => ({
        ...m,
        claim: `backfill:grid:${m.id}`,
        ttl: FootballFeedScheduler.REGRID_CLAIM_SECONDS,
      })),
    ];
    for (const match of work) {
      if (done >= perRun || Date.now() > deadline) break;
      const fixtureId = feedId(match.externalRef);
      if (!fixtureId) continue;
      const claimed = await redis.set(this.key(match.claim), '1', 'EX', match.ttl, 'NX');
      if (claimed !== 'OK') continue;

      try {
        const res = await this.client.fixture(fixtureId);
        left = res.remainingToday ?? left;
        if (res.items[0]) {
          await this.importer.importMatchDetail(match.id, res.items[0], {
            clubTeamId: this.env.FOOTBALL_TEAM_ID,
          });
        }
      } catch (error) {
        // A failed read is not an answer: the match is asked about again on the next run,
        // not a month (or, for a re-read, a year) later.
        await redis.del(this.key(match.claim));
        throw error;
      }
      done += 1;
    }
    return left;
  }

  private async syncStandings(now: Date, redis: Redis): Promise<void> {
    if (await this.lowOnRequests(redis)) return;
    const season = this.season(now);

    const justPlayed = await this.prisma.match.count({
      where: {
        externalRef: { startsWith: FEED_REF_PREFIX },
        status: 'finished',
        kickoffAt: { gte: new Date(now.getTime() - 6 * HOUR), lte: now },
      },
    });

    await this.task(
      redis,
      'standings',
      justPlayed > 0
        ? FootballFeedScheduler.SYNC_AFTER_MATCH_MS
        : FootballFeedScheduler.SYNC_MS,
      FootballFeedScheduler.RETRY_MS,
      async () => {
        const res = await this.client.standings(this.env.FOOTBALL_LEAGUE_ID, season);
        const league = res.items[0];
        if (league) {
          const result = await this.importer.importStandings(league, {
            clubTeamId: this.env.FOOTBALL_TEAM_ID,
          });
          this.logger.log(
            { season, ...result },
            'League table synced from the live data feed',
          );
        }
        return res.remainingToday;
      },
    );
  }

  /**
   * Crests still on the provider's URL, replaced with the club's own copy (crests/crest.ts).
   *
   * Those are rows written before the backend hosted crests; the importer hosts the logos it
   * meets from then on. Not an API request: the logos come from the provider's image host and
   * cost nothing from the day's quota. Claimed like a task, so one instance does it; never
   * while the club is playing, and bounded in time when it does run.
   */
  private async syncCrests(now: Date, redis: Redis): Promise<void> {
    if (!this.crests) return;
    const key = this.key('crests');
    const claimed = await redis.set(
      key,
      now.toISOString(),
      'PX',
      FootballFeedScheduler.CRESTS_MS,
      'NX',
    );
    if (claimed !== 'OK') return;

    const inPlay = await this.prisma.match.count({
      where: {
        status: { in: ['live', 'half_time'] },
        kickoffAt: { gte: new Date(now.getTime() - 5 * HOUR) },
      },
    });
    if (inPlay > 0) {
      await redis.pexpire(key, FootballFeedScheduler.RETRY_MS);
      return;
    }

    try {
      const result = await this.crests.hostPending(
        Date.now() + FootballFeedScheduler.CRESTS_BUDGET_MS,
      );
      if (result.hosted || result.failed || result.cleared) {
        this.logger.log(result, "Team crests moved to the club's own storage");
      }
      if (result.failed) await redis.pexpire(key, FootballFeedScheduler.RETRY_MS);
    } catch (error) {
      await redis.pexpire(key, FootballFeedScheduler.RETRY_MS);
      this.logger.warn({ err: error }, 'Moving team crests failed; will retry');
    }
  }

  /**
   * Nationalities for lineup players the club knows nothing about yet
   * (player-profiles/player-profile.service.ts): a team's season pages, read only when one of
   * its lineup players is missing. These are API requests, so this runs inside the pass and
   * by its rules — never below the reserve, never while the club is playing — and reads one
   * team a run unless the plan has requests to spare.
   */
  private async syncPlayerProfiles(now: Date, redis: Redis): Promise<void> {
    const profiles = this.playerProfiles;
    if (!profiles) return;
    await this.task(
      redis,
      'player-profiles',
      FootballFeedScheduler.PROFILES_MS,
      FootballFeedScheduler.RETRY_MS,
      async () => {
        const value = await redis.get(this.key('remaining'));
        const left = value === null ? NaN : Number(value);
        const remaining = Number.isFinite(left) ? left : null;
        if (remaining !== null && remaining < FootballFeedScheduler.RESERVE * 2) return null;
        const inPlay = await this.prisma.match.count({
          where: {
            status: { in: ['live', 'half_time'] },
            kickoffAt: { gte: new Date(now.getTime() - 5 * HOUR) },
          },
        });
        if (inPlay > 0) return null;

        const plenty = remaining !== null && remaining >= FootballFeedScheduler.PLENTY;
        const pass = await profiles.syncPending({
          teams: plenty
            ? FootballFeedScheduler.PROFILE_TEAMS_PER_RUN_PLENTY
            : FootballFeedScheduler.PROFILE_TEAMS_PER_RUN,
          lookups: plenty
            ? FootballFeedScheduler.PROFILE_LOOKUPS_PER_RUN_PLENTY
            : FootballFeedScheduler.PROFILE_LOOKUPS_PER_RUN,
          deadlineAt: Date.now() + FootballFeedScheduler.PROFILES_BUDGET_MS,
          now,
          fallbackSeason: this.season(now),
        });
        if (pass.requests > 0) {
          this.logger.log(pass, "Lineup players' nationalities read from the live data feed");
        }
        if (pass.more) {
          await redis.pexpire(
            this.key('player-profiles'),
            FootballFeedScheduler.PROFILES_SOON_MS,
          );
        }
        return pass.remaining;
      },
    );
  }

  /**
   * Lineup players whose photo the club has no copy of yet (player-photos/player-photo.ts).
   *
   * The importer hands every lineup it stores to PlayerPhotoService straight away; this sweeps
   * up what that missed — a restart, a failed download, a lineup stored by an older build. Not
   * an API request: photos come from the provider's image host. Claimed like a task, never
   * while the club is playing, and it stands aside while the importer's own run is going.
   */
  private async syncPlayerPhotos(now: Date, redis: Redis): Promise<void> {
    if (!this.playerPhotos) return;
    const key = this.key('player-photos');
    const claimed = await redis.set(
      key,
      now.toISOString(),
      'PX',
      FootballFeedScheduler.PHOTOS_MS,
      'NX',
    );
    if (claimed !== 'OK') return;

    if (this.playerPhotos.busy) {
      await redis.pexpire(key, FootballFeedScheduler.PHOTOS_BUSY_MS);
      return;
    }
    const inPlay = await this.prisma.match.count({
      where: {
        status: { in: ['live', 'half_time'] },
        kickoffAt: { gte: new Date(now.getTime() - 5 * HOUR) },
      },
    });
    if (inPlay > 0) {
      await redis.pexpire(key, FootballFeedScheduler.RETRY_MS);
      return;
    }

    try {
      const result = await this.playerPhotos.hostPending(
        Date.now() + FootballFeedScheduler.PHOTOS_BUDGET_MS,
      );
      if (result.hosted || result.failed) {
        this.logger.log(result, "Lineup photos copied to the club's own storage");
      }
      // A full sweep may have left more behind; so may a failure. Either way, soon.
      if (result.failed || result.hosted + result.none >= PlayerPhotoService.PASS_CAP) {
        await redis.pexpire(key, FootballFeedScheduler.PHOTOS_BUSY_MS);
      }
    } catch (error) {
      await redis.pexpire(key, FootballFeedScheduler.RETRY_MS);
      this.logger.warn({ err: error }, 'Copying lineup photos failed; will retry');
    }
  }

  // -------------------------------------------------------------------------

  /**
   * Run `work` if this instance claims the task, and record what the provider says is left.
   *
   * The claim's expiry is the interval. A failure shortens it to `retryMs`, so a provider
   * blip is retried within minutes rather than hours, and lengthens nothing — except the
   * failures retrying cannot fix, which pause the whole feed (see pauseFor).
   */
  private async task(
    redis: Redis,
    name: string,
    intervalMs: number,
    retryMs: number,
    work: () => Promise<number | null>,
  ): Promise<void> {
    // Checked per task as well as per pass: a refusal earlier in this pass pauses the rest.
    if (await redis.exists(this.key('paused'))) return;
    const key = this.key(name);
    const claimed = await redis.set(key, new Date().toISOString(), 'PX', intervalMs, 'NX');
    if (claimed !== 'OK') return;

    try {
      const remaining = await work();
      if (remaining !== null) {
        await redis.set(this.key('remaining'), String(remaining), 'EX', 24 * 3600);
      }
    } catch (error) {
      if (error instanceof FeedError && error.kind !== 'transient') {
        await this.pauseFor(redis, error);
        return;
      }
      await redis.pexpire(key, retryMs);
      this.logger.warn(
        { err: error, task: name },
        'Live data feed request failed; will retry',
      );
    }
  }

  /**
   * Stop asking the provider for a while, every instance at once.
   *
   *   - quota: until just after the provider's daily reset at midnight UTC.
   *   - plan: six hours. The plan does not cover what the feed needs — usually the current
   *     season on the free plan — and nothing changes until someone upgrades it.
   *   - auth: an hour. The key is wrong or revoked; the log says so, loudly, once an hour.
   */
  private async pauseFor(redis: Redis, error: FeedError): Promise<void> {
    const now = Date.now();
    const midnight = new Date();
    midnight.setUTCHours(24, 5, 0, 0);
    const ms =
      error.kind === 'quota'
        ? midnight.getTime() - now
        : error.kind === 'plan'
          ? 6 * HOUR
          : HOUR;

    await redis.set(this.key('paused'), error.kind, 'PX', Math.max(ms, MINUTE));
    const advice = {
      quota:
        "The day's API-Football requests are used up; the feed resumes after the daily reset.",
      plan: 'The API-Football plan does not cover this request — usually the current season on the free plan. Upgrade the plan in the API-Football dashboard.',
      auth: 'API-Football rejected FOOTBALL_API_KEY. Check the key in the API-Football dashboard.',
    }[error.kind as 'quota' | 'plan' | 'auth'];
    this.logger.error(
      { provider: error.message, pausedForMs: ms },
      `Live data feed paused. ${advice}`,
    );
  }

  private async lowOnRequests(redis: Redis): Promise<boolean> {
    const value = await redis.get(this.key('remaining'));
    if (value === null) return false;
    const remaining = Number(value);
    return Number.isFinite(remaining) && remaining < FootballFeedScheduler.RESERVE;
  }
}
