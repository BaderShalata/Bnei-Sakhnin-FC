import Redis from 'ioredis';

import { loadEnv } from '@/config/env';
import {
  CLUB_SITE_PASS_KEY,
  CLUB_SITE_PASS_LOCK_MS,
} from '@/modules/football/club-site-feed/club-site-feed.scheduler';

/** Renews the pass, or releases it, only while the holder still has it. */
const RENEW =
  "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('pexpire', KEYS[1], ARGV[2]) end return 0";
const RELEASE =
  "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) end return 0";

/**
 * The club website feed's pass, held by an integration test that runs the importer against a
 * development database.
 *
 * That database may be the one a running API reads the real website into. Holding the pass the
 * scheduler takes before every read (ClubSiteFeedScheduler.runOnce) makes that API wait for the
 * test, rather than read the real website into the database in the middle of it.
 */
export class ClubSitePass {
  private readonly redis = new Redis(loadEnv().REDIS_URL, { maxRetriesPerRequest: 1 });
  private readonly token: string;
  /** Whether this run took the pass: one that never did leaves the database to whoever has it. */
  held = false;

  constructor(holder: string) {
    this.token = `${holder}:${process.pid}:${Date.now()}`;
  }

  /**
   * Takes the pass, waiting for whoever holds it: a read by a running API, or another test
   * run. Neither holds it longer than the lock's own life.
   */
  async take(): Promise<void> {
    const giveUpAt = Date.now() + CLUB_SITE_PASS_LOCK_MS;
    while (
      (await this.redis.set(
        CLUB_SITE_PASS_KEY,
        this.token,
        'PX',
        CLUB_SITE_PASS_LOCK_MS,
        'NX',
      )) !== 'OK'
    ) {
      if (Date.now() > giveUpAt) {
        throw new Error(`${CLUB_SITE_PASS_KEY} was held for longer than a pass may hold it`);
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    this.held = true;
  }

  /**
   * Holds the pass for another lock's life, from before each test, since a test may take up to
   * its timeout. A run that lost it stops rather than racing a real read.
   */
  async renew(): Promise<void> {
    const renewed = await this.redis.eval(
      RENEW,
      1,
      CLUB_SITE_PASS_KEY,
      this.token,
      CLUB_SITE_PASS_LOCK_MS,
    );
    if (renewed !== 1) throw new Error(`This run no longer holds ${CLUB_SITE_PASS_KEY}`);
  }

  /** Gives the pass back, if this run still has it, and closes the connection. */
  async release(): Promise<void> {
    try {
      if (this.held) await this.redis.eval(RELEASE, 1, CLUB_SITE_PASS_KEY, this.token);
    } finally {
      this.redis.disconnect();
    }
  }
}

/** How long a setup that takes the pass may take: waiting for it, then its own work. */
export const TAKE_PASS_TIMEOUT_MS = CLUB_SITE_PASS_LOCK_MS + 30_000;
