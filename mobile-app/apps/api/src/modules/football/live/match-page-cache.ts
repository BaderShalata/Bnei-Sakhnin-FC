import { Injectable } from '@nestjs/common';

import type { MatchDetailView } from '../match-detail.service';

interface Entry {
  at: number;
  page: Promise<MatchDetailView>;
}

/**
 * Match pages (GET /football/matches/:id), kept for a few seconds in each language.
 *
 * Built for the moment a goal goes in: every supporter watching hears of it on the live
 * connection at the same instant (MatchLiveService) and asks for the page again. The first
 * request builds it and every other one shares that answer, in flight or finished, rather than
 * each running the page's half-dozen queries.
 *
 * Fresh, not just recent: MatchChangesService drops a match's pages the moment it changes, on
 * every API instance, before telling the apps. The time limit only bounds what nothing
 * announces, such as a player's name corrected in the admin.
 *
 * Shared answers are also identical answers: an unchanged page serializes to the same bytes,
 * so its ETag lets the app's revalidation come back as 304 Not Modified.
 */
@Injectable()
export class MatchPageCache {
  static readonly TTL_MS = 30_000;
  /** Matches times languages; far more than are ever being watched at once. */
  static readonly MAX_PAGES = 300;

  private readonly pages = new Map<string, Entry>();

  /** The page, built by `build` unless a recent one is at hand. A failed build is not kept. */
  get(
    matchId: string,
    locale: string,
    build: () => Promise<MatchDetailView>,
    now: number = Date.now(),
  ): Promise<MatchDetailView> {
    const key = `${matchId}|${locale}`;
    const hit = this.pages.get(key);
    if (hit && now - hit.at < MatchPageCache.TTL_MS) return hit.page;

    const entry: Entry = { at: now, page: build() };
    // Re-inserted, so the map's order is oldest first and the oldest page goes when it is full.
    this.pages.delete(key);
    this.pages.set(key, entry);
    if (this.pages.size > MatchPageCache.MAX_PAGES) {
      const oldest = this.pages.keys().next().value;
      if (oldest !== undefined) this.pages.delete(oldest);
    }
    entry.page.catch(() => {
      if (this.pages.get(key) === entry) this.pages.delete(key);
    });
    return entry.page;
  }

  /** Forget every language's page of this match. */
  invalidate(matchId: string): void {
    const prefix = `${matchId}|`;
    for (const key of [...this.pages.keys()]) {
      if (key.startsWith(prefix)) this.pages.delete(key);
    }
  }
}
