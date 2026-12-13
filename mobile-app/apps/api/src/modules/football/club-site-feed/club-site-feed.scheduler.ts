import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import Redis from 'ioredis';

import { loadEnv } from '@/config/env';
import { PrismaService } from '@/shared/database/prisma.service';
import { ClubSiteDatabase } from './club-site-database';
import { ClubSiteImportService } from './club-site-import.service';
import { CLUB_SITE_REF_PREFIX } from './club-site.mapping';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

/**
 * Decides when the backend reads the club website's database, and makes sure only one API
 * instance does.
 *
 * **One read, every reader.** As with the API-Football feed it replaces, supporters' phones
 * never reach the website: what is read lands in this API's football tables and every app
 * reads it from there.
 *
 * **One reader, however many API instances.** Each pass and each task is claimed with a Redis
 * key only one instance can set (`SET NX PX`), and the key's expiry is the schedule; with Redis
 * unreachable the feed waits rather than letting every instance read on its own.
 *
 * **The schedule.** Reading is a few indexed queries through one tunnel, so it can be often:
 *
 *   - matches, scores and the table: every 30 seconds from half an hour before a club match
 *     until it is over, every 5 minutes otherwise — the website's own sync sets the pace;
 *   - lineups and statistics: with the above for the match in play or played today, and for
 *     the whole season every 30 minutes, which also fills in a season when the feed starts;
 *   - highlights: every 15 minutes.
 */
@Injectable()
export class ClubSiteFeedScheduler implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('ClubSiteFeed');
  private readonly env = loadEnv();

  private static readonly TICK_MS = 5_000;
  /** Longer than any pass takes; only matters if an instance dies holding the pass. */
  private static readonly PASS_LOCK_MS = 3 * MINUTE;
  private static readonly LIVE_MS = 30_000;
  private static readonly QUIET_MS = 5 * MINUTE;
  private static readonly DETAILS_MS = 30 * MINUTE;
  private static readonly HIGHLIGHTS_MS = 15 * MINUTE;
  /** After a failure — the tunnel down, the website's database restarting — try again soon. */
  private static readonly RETRY_MS = MINUTE;
  /** Polled often from this long before a club match's kick-off. */
  private static readonly LEAD_MS = 30 * MINUTE;

  private redis: Redis | undefined;
  private timer: NodeJS.Timeout | undefined;
  private firstRun: NodeJS.Timeout | undefined;
  private running = false;
  private stopped = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly site: ClubSiteDatabase,
    private readonly importer: ClubSiteImportService,
  ) {}

  onModuleInit(): void {
    // Not started under test: a timer that outlives the suite hangs it, and runOnce() is what
    // the tests call.
    if (this.env.NODE_ENV === 'test') return;

    if (!this.site.enabled) {
      this.logger.log(
        'Club website feed is off (CLUB_SITE_DATABASE_URL is not set). Match data comes from the admin match console.',
      );
      return;
    }

    this.redis = new Redis(this.env.REDIS_URL, { maxRetriesPerRequest: 1, lazyConnect: true });
    this.timer = setInterval(() => void this.tick(), ClubSiteFeedScheduler.TICK_MS);
    this.firstRun = setTimeout(() => void this.tick(), 3_000);
    this.logger.log(
      `Club website feed on: team ${this.env.CLUB_SITE_TEAM_ID}, league ${this.env.CLUB_SITE_LEAGUE_ID}`,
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
      this.logger.error({ err: error }, 'Club website feed pass failed');
    } finally {
      this.running = false;
    }
  }

  /**
   * One pass over every task. Exposed for tests, with Redis and the clock supplied.
   *
   * The pass is exclusive across instances, not just each task: the matches and the table
   * both create a team the first time they meet it, and two instances doing that at once
   * would create the same club twice.
   */
  async runOnce(now: Date, redis: Redis | undefined = this.redis): Promise<void> {
    if (!redis) return;
    const token = `${process.pid}:${now.getTime()}:${Math.random()}`;
    const held = await redis.set(
      this.key('pass'),
      token,
      'PX',
      ClubSiteFeedScheduler.PASS_LOCK_MS,
      'NX',
    );
    if (held !== 'OK') return;
    try {
      await this.syncMatches(now, redis);
      await this.syncHighlights(redis);
    } finally {
      // Released only if still ours: a pass that overran its lock must not release the next
      // holder's.
      await redis.eval(
        "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) end return 0",
        1,
        this.key('pass'),
        token,
      );
    }
  }

  private async syncMatches(now: Date, redis: Redis): Promise<void> {
    const interval = (await this.clubMatchNear(now))
      ? ClubSiteFeedScheduler.LIVE_MS
      : ClubSiteFeedScheduler.QUIET_MS;
    if (!(await this.claim(redis, 'matches', interval))) return;
    // The whole season's lineups and statistics, when that is due too.
    const allDetails = await this.claim(redis, 'details', ClubSiteFeedScheduler.DETAILS_MS);

    try {
      const summary = await this.importer.syncMatches(now, { allDetails });
      if (
        summary.created ||
        summary.updated ||
        summary.standings ||
        summary.lineups ||
        summary.stats
      ) {
        this.logger.log(summary, 'Matches synced from the club website');
      }
    } catch (error) {
      await redis.pexpire(this.key('matches'), ClubSiteFeedScheduler.RETRY_MS);
      if (allDetails) await redis.del(this.key('details'));
      this.logger.warn(
        { err: error },
        'Reading matches from the club website failed; will retry',
      );
    }
  }

  private async syncHighlights(redis: Redis): Promise<void> {
    if (!(await this.claim(redis, 'highlights', ClubSiteFeedScheduler.HIGHLIGHTS_MS))) return;
    try {
      const summary = await this.importer.syncHighlights();
      if (summary.created || summary.updated || summary.unpublished || summary.thumbnails) {
        this.logger.log(summary, 'Highlights synced from the club website');
      }
    } catch (error) {
      await redis.pexpire(this.key('highlights'), ClubSiteFeedScheduler.RETRY_MS);
      this.logger.warn(
        { err: error },
        'Reading highlights from the club website failed; will retry',
      );
    }
  }

  /**
   * A club match in play, or about to be: from LEAD_MS before kick-off, and for three hours
   * after it while the website still has it as not started — its sync can lag the whistle.
   */
  private async clubMatchNear(now: Date): Promise<boolean> {
    const count = await this.prisma.match.count({
      where: {
        externalRef: { startsWith: CLUB_SITE_REF_PREFIX },
        feedPausedAt: null,
        OR: [
          {
            status: { in: ['live', 'half_time'] },
            kickoffAt: { gte: new Date(now.getTime() - 5 * HOUR) },
          },
          {
            status: 'scheduled',
            kickoffAt: {
              gte: new Date(now.getTime() - 3 * HOUR),
              lte: new Date(now.getTime() + ClubSiteFeedScheduler.LEAD_MS),
            },
          },
        ],
      },
    });
    return count > 0;
  }

  private async claim(redis: Redis, name: string, intervalMs: number): Promise<boolean> {
    const claimed = await redis.set(
      this.key(name),
      new Date().toISOString(),
      'PX',
      intervalMs,
      'NX',
    );
    return claimed === 'OK';
  }

  private key(name: string): string {
    return `club-site-feed:${name}`;
  }
}
