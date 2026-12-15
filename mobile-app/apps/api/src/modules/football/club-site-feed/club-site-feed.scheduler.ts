import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import Redis from 'ioredis';

import { loadEnv } from '@/config/env';
import { PrismaService } from '@/shared/database/prisma.service';
import { ClubSiteDatabase } from './club-site-database';
import { ClubSiteImportService } from './club-site-import.service';
import { ClubSiteSignals, type ClubSiteTopic } from './club-site-signals';
import { CLUB_SITE_REF_PREFIX } from './club-site.mapping';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

/**
 * The Redis key that makes a pass exclusive, and how long a pass may hold it: longer than any
 * pass takes, so it only runs out when an instance dies holding the pass.
 *
 * Exported for the integration tests, which hold the pass while they run the importer against
 * a development database: an API reading the real website into the same database waits for
 * them rather than reading in the middle of a test.
 */
export const CLUB_SITE_PASS_KEY = 'club-site-feed:pass';
export const CLUB_SITE_PASS_LOCK_MS = 3 * MINUTE;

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
 * **Told, not just polling.** The website signals the changes it commits to what the feed reads
 * — each task of its own sync with the Israel Football Association's data, and its admin's
 * saves of a match, a team, a highlight, a story or a player — and the feed reads them within a
 * second or two (ClubSiteSignals). A signal is noted in Redis, so whichever instance holds the
 * next pass reads it, and signalled reads of one topic are at least SIGNAL_GAP_MS apart.
 *
 * **The schedule.** Reading is a few indexed queries through one tunnel, so it can be often:
 *
 *   - matches, scores and the table: every 30 seconds from half an hour before a club match
 *     until it is over, every 5 minutes otherwise;
 *   - lineups and statistics: with the above for the match in play or played today, and for
 *     the whole season every 30 minutes, which also fills in a season when the feed starts;
 *   - highlights: every 15 minutes;
 *   - news, and the squad with each player's season figures: every 10 minutes.
 *
 * While the website's signals are arriving, polling is only the safety net: every 2 minutes
 * near a match, 15 otherwise, and 30 for highlights, news and the squad. Any signal counts, so
 * a change the website does not signal (a story or a player saved on a website built before it
 * signalled them) waits up to that long. If they stop — the connection is down, or the website
 * runs a build without them — the schedule above is back within minutes.
 */
@Injectable()
export class ClubSiteFeedScheduler implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('ClubSiteFeed');
  private readonly env = loadEnv();

  private static readonly TICK_MS = 5_000;
  private static readonly LIVE_MS = 30_000;
  private static readonly QUIET_MS = 5 * MINUTE;
  private static readonly DETAILS_MS = 30 * MINUTE;
  private static readonly HIGHLIGHTS_MS = 15 * MINUTE;
  private static readonly NEWS_MS = 10 * MINUTE;
  private static readonly PLAYERS_MS = 10 * MINUTE;
  /** The safety-net polling while the website's signals arrive. */
  private static readonly SIGNALLED_LIVE_MS = 2 * MINUTE;
  private static readonly SIGNALLED_QUIET_MS = 15 * MINUTE;
  private static readonly SIGNALLED_HIGHLIGHTS_MS = 30 * MINUTE;
  private static readonly SIGNALLED_NEWS_MS = 30 * MINUTE;
  private static readonly SIGNALLED_PLAYERS_MS = 30 * MINUTE;
  /**
   * Signals count as arriving if one came within this long. The website's sync reports in at
   * least every minute near a match and every ten minutes otherwise.
   */
  private static readonly HEARD_LIVE_MS = 3 * MINUTE;
  private static readonly HEARD_QUIET_MS = 25 * MINUTE;
  /** Signals come in bursts, a sync writing the rounds and then the table: wait for the rest. */
  private static readonly SETTLE_MS = 1_000;
  /** At most one signalled read of a topic this often; a signal in between is read after it. */
  private static readonly SIGNAL_GAP_MS = 10_000;
  /** After a failure — the tunnel down, the website's database restarting — try again soon. */
  private static readonly RETRY_MS = MINUTE;
  /** Polled often from this long before a club match's kick-off. */
  private static readonly LEAD_MS = 30 * MINUTE;

  private redis: Redis | undefined;
  private timer: NodeJS.Timeout | undefined;
  private firstRun: NodeJS.Timeout | undefined;
  private settle: NodeJS.Timeout | undefined;
  private running = false;
  private stopped = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly site: ClubSiteDatabase,
    private readonly importer: ClubSiteImportService,
    private readonly signals: ClubSiteSignals,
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
    this.signals.start((topic) => void this.signalled(topic));
    this.logger.log(
      `Club website feed on: team ${this.env.CLUB_SITE_TEAM_ID}, league ${this.env.CLUB_SITE_LEAGUE_ID}`,
    );
  }

  async onModuleDestroy(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
    if (this.firstRun) clearTimeout(this.firstRun);
    if (this.settle) clearTimeout(this.settle);
    await this.signals.stop();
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
   * The website changed something. Noted in Redis, where whichever instance holds the next pass
   * sees it, and a pass is started once the burst it came in has settled. A pass already running
   * leaves the note for the next tick.
   *
   * Exposed for tests, with Redis supplied.
   */
  async signalled(topic: ClubSiteTopic, redis: Redis | undefined = this.redis): Promise<void> {
    if (this.stopped || !redis) return;
    try {
      await redis.set(this.key(`changed:${topic}`), new Date().toISOString(), 'PX', HOUR);
    } catch (error) {
      this.logger.warn({ err: error }, 'Could not note a signal from the club website');
      return;
    }
    if (redis !== this.redis) return;
    this.settle ??= setTimeout(() => {
      this.settle = undefined;
      void this.tick();
    }, ClubSiteFeedScheduler.SETTLE_MS);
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
      CLUB_SITE_PASS_KEY,
      token,
      'PX',
      CLUB_SITE_PASS_LOCK_MS,
      'NX',
    );
    if (held !== 'OK') return;
    try {
      await this.syncMatches(now, redis);
      await this.syncHighlights(now, redis);
      await this.syncNews(now, redis);
      await this.syncPlayers(now, redis);
    } finally {
      // Released only if still ours: a pass that overran its lock must not release the next
      // holder's.
      await redis.eval(
        "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) end return 0",
        1,
        CLUB_SITE_PASS_KEY,
        token,
      );
    }
  }

  private async syncMatches(now: Date, redis: Redis): Promise<void> {
    const near = await this.clubMatchNear(now);
    const told = this.signals.heardWithin(
      near ? ClubSiteFeedScheduler.HEARD_LIVE_MS : ClubSiteFeedScheduler.HEARD_QUIET_MS,
      now.getTime(),
    );
    const interval = near
      ? told
        ? ClubSiteFeedScheduler.SIGNALLED_LIVE_MS
        : ClubSiteFeedScheduler.LIVE_MS
      : told
        ? ClubSiteFeedScheduler.SIGNALLED_QUIET_MS
        : ClubSiteFeedScheduler.QUIET_MS;
    if (!(await this.due(redis, 'matches', interval, now))) return;
    // The whole season's lineups and statistics, when that is due too.
    const allDetails = await this.claim(
      redis,
      'details',
      ClubSiteFeedScheduler.DETAILS_MS,
      now,
    );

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

  private async syncHighlights(now: Date, redis: Redis): Promise<void> {
    const told = this.signals.heardWithin(ClubSiteFeedScheduler.HEARD_QUIET_MS, now.getTime());
    const interval = told
      ? ClubSiteFeedScheduler.SIGNALLED_HIGHLIGHTS_MS
      : ClubSiteFeedScheduler.HIGHLIGHTS_MS;
    if (!(await this.due(redis, 'highlights', interval, now))) return;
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

  private async syncNews(now: Date, redis: Redis): Promise<void> {
    const told = this.signals.heardWithin(ClubSiteFeedScheduler.HEARD_QUIET_MS, now.getTime());
    const interval = told
      ? ClubSiteFeedScheduler.SIGNALLED_NEWS_MS
      : ClubSiteFeedScheduler.NEWS_MS;
    if (!(await this.due(redis, 'news', interval, now))) return;
    try {
      const summary = await this.importer.syncNews();
      if (summary.created || summary.updated || summary.unpublished || summary.covers) {
        this.logger.log(summary, 'News synced from the club website');
      }
    } catch (error) {
      await redis.pexpire(this.key('news'), ClubSiteFeedScheduler.RETRY_MS);
      this.logger.warn(
        { err: error },
        'Reading news from the club website failed; will retry',
      );
    }
  }

  private async syncPlayers(now: Date, redis: Redis): Promise<void> {
    const told = this.signals.heardWithin(ClubSiteFeedScheduler.HEARD_QUIET_MS, now.getTime());
    const interval = told
      ? ClubSiteFeedScheduler.SIGNALLED_PLAYERS_MS
      : ClubSiteFeedScheduler.PLAYERS_MS;
    if (!(await this.due(redis, 'players', interval, now))) return;
    try {
      const summary = await this.importer.syncPlayers();
      if (summary.created || summary.updated || summary.deactivated || summary.photos) {
        this.logger.log(summary, 'Squad synced from the club website');
      }
    } catch (error) {
      await redis.pexpire(this.key('players'), ClubSiteFeedScheduler.RETRY_MS);
      this.logger.warn(
        { err: error },
        'Reading the squad from the club website failed; will retry',
      );
    }
  }

  /**
   * Whether `topic` is read in this pass: its interval is up, or the website signalled a change
   * not yet read and the last signalled read was SIGNAL_GAP_MS ago, in which case the interval
   * starts again too. The signal is cleared before the read, so one that arrives during it is
   * read in a later pass.
   */
  private async due(
    redis: Redis,
    topic: ClubSiteTopic,
    intervalMs: number,
    now: Date,
  ): Promise<boolean> {
    let due = await this.claim(redis, topic, intervalMs, now);
    if (!due && (await redis.exists(this.key(`changed:${topic}`))) > 0) {
      due = await this.claim(
        redis,
        `signalled:${topic}`,
        ClubSiteFeedScheduler.SIGNAL_GAP_MS,
        now,
      );
      if (due) await redis.set(this.key(topic), now.toISOString(), 'PX', intervalMs);
    }
    if (due) await redis.del(this.key(`changed:${topic}`));
    return due;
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

  /**
   * Claims a task for `intervalMs`. A claim made under a longer interval — before a match drew
   * near, or while the website's signals were arriving — gives way once the shorter one has
   * passed since it, rather than when it runs out. Only called inside the pass, so no other
   * instance is claiming at the same time.
   */
  private async claim(
    redis: Redis,
    name: string,
    intervalMs: number,
    now: Date = new Date(),
  ): Promise<boolean> {
    const key = this.key(name);
    const stamp = now.toISOString();
    if ((await redis.set(key, stamp, 'PX', intervalMs, 'NX')) === 'OK') return true;
    const since = Date.parse((await redis.get(key)) ?? '');
    if (Number.isNaN(since) || now.getTime() - since < intervalMs) return false;
    await redis.set(key, stamp, 'PX', intervalMs);
    return true;
  }

  private key(name: string): string {
    return `club-site-feed:${name}`;
  }
}
