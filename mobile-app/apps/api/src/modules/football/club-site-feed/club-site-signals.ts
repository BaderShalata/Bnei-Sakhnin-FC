import { Injectable, Logger } from '@nestjs/common';

import { ClubSiteDatabase, type ClubSiteListener } from './club-site-database';

/** The channel the website notifies on: src/custom_services/appSignal.ts in the website's code. */
export const CLUB_SITE_CHANNEL = 'club_site_sync';

/**
 * What a signal asks the feed to read: the matches pass (fixtures, scores, the table, lineups,
 * statistics), the highlights, the news, or the squad.
 */
export type ClubSiteTopic = 'matches' | 'highlights' | 'news' | 'players';

/** Every topic, for a signal that could mean anything: a connection made or made again. */
export const CLUB_SITE_TOPICS: readonly ClubSiteTopic[] = [
  'matches',
  'highlights',
  'news',
  'players',
];

/**
 * The website's signal, as the feed acts on it: what to read. The payload names what changed:
 * one of the website's auto-sync tasks ("rounds", "standings", "stats", "teams", "players") or
 * admin saves ("admin-match", "admin-team", "highlights", "posts", and "players" for a player
 * saved or hidden from its list). Highlights, posts and players have a pass of their own.
 * "stats" is the players' match figures as well as the teams', and the squad's appearances,
 * goals and assists are counted from them, so it reads the squad too. Anything else, including
 * a name this API does not know yet, is a reason to read the matches.
 */
export function topicsOf(payload: string): readonly ClubSiteTopic[] {
  switch (payload.trim()) {
    case 'highlights':
      return ['highlights'];
    case 'posts':
      return ['news'];
    case 'players':
      return ['players'];
    case 'stats':
      return ['matches', 'players'];
    default:
      return ['matches'];
  }
}

/** Delays before listening again after the connection goes; the last one repeats. */
const RECONNECT_MS = [2_000, 5_000, 15_000, 30_000, 60_000] as const;

/**
 * The website telling this API that its football data changed, so that the feed reads it now
 * rather than at its next poll.
 *
 * The website NOTIFYs on CLUB_SITE_CHANNEL after each task of its auto-sync, and after its admin
 * saves a match, a team, a highlight, a story or a player, or hides a player from its list or
 * shows them again (topicsOf); anything else it changes is read at the next poll. This keeps one
 * connection LISTENing on it, through the feed's tunnel and as read-only as the feed's queries
 * (ClubSiteDatabase.listen). A dropped connection is opened
 * again after a growing delay, and every connection counts as a signal for everything: what
 * changed while nobody was listening was not heard.
 *
 * Nothing depends on the signals arriving. The scheduler keeps polling, and only polls less
 * often while they do (`heardWithin`): a website that has not yet been rebuilt with the
 * notifications, or a connection that is down, leaves the feed exactly as it was without them.
 */
@Injectable()
export class ClubSiteSignals {
  private readonly logger = new Logger('ClubSiteSignals');

  private listener: ClubSiteListener | undefined;
  private retry: NodeJS.Timeout | undefined;
  private failures = 0;
  private running = false;
  private lastHeardAt = Number.NEGATIVE_INFINITY;
  private onSignal: ((topic: ClubSiteTopic) => void) | undefined;

  constructor(private readonly site: ClubSiteDatabase) {}

  /** Start listening; `onSignal` is called for each signal, and for every topic on every (re)connection. */
  start(onSignal: (topic: ClubSiteTopic) => void): void {
    if (this.running) return;
    this.running = true;
    this.onSignal = onSignal;
    void this.connect();
  }

  async stop(): Promise<void> {
    this.running = false;
    if (this.retry) clearTimeout(this.retry);
    this.retry = undefined;
    const listener = this.listener;
    this.listener = undefined;
    await listener?.close();
  }

  /** Whether the connection is up and the website has sent a signal within the last `ms`. */
  heardWithin(ms: number, now: number = Date.now()): boolean {
    return this.listener !== undefined && now - this.lastHeardAt <= ms;
  }

  private async connect(): Promise<void> {
    this.retry = undefined;
    if (!this.running) return;
    let listener: ClubSiteListener;
    try {
      listener = await this.site.listen(
        CLUB_SITE_CHANNEL,
        (payload) => this.heard(payload),
        (error) => this.lost(error),
      );
    } catch (error) {
      this.lost(error instanceof Error ? error : new Error(String(error)));
      return;
    }
    if (!this.running) {
      await listener.close();
      return;
    }
    this.listener = listener;
    this.logger.log(
      this.failures > 0
        ? 'Listening to the club website again'
        : 'Listening to the club website for changes',
    );
    this.failures = 0;
    // Whatever changed while nobody was listening was not heard: read everything.
    for (const topic of CLUB_SITE_TOPICS) this.onSignal?.(topic);
  }

  private heard(payload: string): void {
    this.lastHeardAt = Date.now();
    for (const topic of topicsOf(payload)) this.onSignal?.(topic);
  }

  private lost(error: Error): void {
    this.listener = undefined;
    if (!this.running || this.retry) return;
    const delay = RECONNECT_MS[Math.min(this.failures, RECONNECT_MS.length - 1)]!;
    this.failures += 1;
    // Quietly at first: the tunnel drops now and then, and the next try usually works.
    if (this.failures >= 3) {
      this.logger.warn(
        { err: error },
        `Not listening to the club website; trying again in ${delay / 1000}s`,
      );
    }
    this.retry = setTimeout(() => void this.connect(), delay);
    this.retry.unref();
  }
}
