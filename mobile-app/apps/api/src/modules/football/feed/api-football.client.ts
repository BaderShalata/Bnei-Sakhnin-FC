import { Injectable } from '@nestjs/common';

import { loadEnv } from '@/config/env';
import type {
  ApiEnvelope,
  ApiFixture,
  ApiPlayerProfile,
  ApiStandingsLeague,
} from './api-football.types';

/**
 * Why a call to the provider failed, sorted by what the feed should do about it.
 *
 *   - `quota`: the day's requests are spent. Nothing will work until the provider's daily
 *     reset, so the feed stops asking rather than spending the morning being refused.
 *   - `auth`: the key is wrong, revoked or suspended. Retrying cannot fix it.
 *   - `plan`: the account's plan does not cover what was asked for — on the free plan, most
 *     often the current season. Retrying cannot fix that either.
 *   - `transient`: a timeout, a 5xx, a network blip. Worth another try later.
 */
export type FeedErrorKind = 'quota' | 'auth' | 'plan' | 'transient';

export class FeedError extends Error {
  constructor(
    readonly kind: FeedErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'FeedError';
  }
}

export interface FeedResponse<T> {
  items: T[];
  /** Requests left today, from the provider's own header. Null when it did not say. */
  remainingToday: number | null;
  /** How many pages the list has, for one the provider pages; null when it did not say. */
  totalPages?: number | null;
}

/**
 * Sort the provider's error messages into a kind.
 *
 * **API-Football reports most failures as HTTP 200** with the reason in an `errors` object —
 * a spent quota, a bad key and a season the plan does not cover all arrive looking like a
 * successful empty response. Reading `response` without checking `errors` is how a feed
 * silently shows "no fixtures" for a season instead of saying the plan does not include it.
 */
export function classifyErrors(errors: ApiEnvelope<unknown>['errors']): FeedError | null {
  if (Array.isArray(errors)) {
    return errors.length === 0 ? null : new FeedError('transient', JSON.stringify(errors));
  }
  const entries = Object.entries(errors ?? {});
  if (entries.length === 0) return null;

  const message = entries.map(([field, text]) => `${field}: ${text}`).join('; ');
  const fields = entries.map(([field]) => field.toLowerCase());
  const text = message.toLowerCase();

  if (fields.includes('requests') || text.includes('request limit')) {
    return new FeedError('quota', message);
  }
  if (
    fields.includes('token') ||
    fields.includes('access') ||
    text.includes('application key')
  ) {
    return new FeedError('auth', message);
  }
  if (fields.includes('plan') || text.includes('plan')) {
    return new FeedError('plan', message);
  }
  // `rateLimit` is the per-minute limit: it clears by itself within the minute.
  return new FeedError('transient', message);
}

/**
 * The only code in the system that talks to API-Football.
 *
 * Server-side by construction: the key comes from this process's environment and never
 * leaves it — not in a response, not in a log line, not in an error message. Apps and the
 * admin read match data from this API's own endpoints; nothing outside the backend has the
 * key or the provider's address.
 */
@Injectable()
export class ApiFootballClient {
  private readonly env = loadEnv();

  /** A slow provider must not hold a sync, and the lock it runs under, for minutes. */
  private static readonly TIMEOUT_MS = 10_000;

  get enabled(): boolean {
    return this.env.FOOTBALL_API_KEY !== undefined;
  }

  /** Every fixture the club plays in a season, across every competition. */
  async teamFixtures(teamId: number, season: number): Promise<FeedResponse<ApiFixture>> {
    return this.get<ApiFixture>('/fixtures', { team: String(teamId), season: String(season) });
  }

  /** One fixture with its events, lineups, team statistics and player ratings. */
  async fixture(fixtureId: number): Promise<FeedResponse<ApiFixture>> {
    return this.get<ApiFixture>('/fixtures', { id: String(fixtureId) });
  }

  async standings(
    leagueId: number,
    season: number,
  ): Promise<FeedResponse<ApiStandingsLeague>> {
    return this.get<ApiStandingsLeague>('/standings', {
      league: String(leagueId),
      season: String(season),
    });
  }

  /**
   * One page of the players a team has in a season — the squad and anyone who played for it —
   * twenty to a page. How every lineup player's nationality is known: one request covers a
   * team's whole season, where asking player by player would cost one each.
   */
  async teamPlayers(
    teamId: number,
    season: number,
    page: number,
  ): Promise<FeedResponse<ApiPlayerProfile>> {
    return this.get<ApiPlayerProfile>('/players', {
      team: String(teamId),
      season: String(season),
      page: String(page),
    });
  }

  /**
   * One player's own profile, whatever the season: for a lineup player their team's pages
   * leave out, whose country it usually has.
   */
  async playerProfile(playerId: number): Promise<FeedResponse<ApiPlayerProfile>> {
    return this.get<ApiPlayerProfile>('/players/profiles', { player: String(playerId) });
  }

  private async get<T>(path: string, query: Record<string, string>): Promise<FeedResponse<T>> {
    const key = this.env.FOOTBALL_API_KEY;
    if (!key) throw new FeedError('auth', 'FOOTBALL_API_KEY is not set');

    const url = new URL(
      path.replace(/^\//, ''),
      this.env.FOOTBALL_API_URL.replace(/\/?$/, '/'),
    );
    for (const [name, value] of Object.entries(query)) url.searchParams.set(name, value);

    let res: Response;
    try {
      res = await fetch(url, {
        headers: { 'x-apisports-key': key, accept: 'application/json' },
        signal: AbortSignal.timeout(ApiFootballClient.TIMEOUT_MS),
      });
    } catch (error) {
      // The cause is a network error or the timeout. Its message never contains the key,
      // which travels in a header, not the URL.
      const reason = error instanceof Error ? error.message : String(error);
      throw new FeedError('transient', `${path} unreachable: ${reason}`);
    }

    const remainingHeader = res.headers.get('x-ratelimit-requests-remaining');
    const remaining = remainingHeader === null ? NaN : Number(remainingHeader);
    const remainingToday = Number.isFinite(remaining) ? remaining : null;

    if (res.status === 401 || res.status === 403) {
      throw new FeedError('auth', `${path} answered ${res.status}`);
    }
    if (res.status === 429) {
      throw new FeedError(
        remainingToday === 0 ? 'quota' : 'transient',
        `${path} answered 429`,
      );
    }
    if (!res.ok) {
      throw new FeedError('transient', `${path} answered ${res.status}`);
    }

    let body: ApiEnvelope<T>;
    try {
      body = (await res.json()) as ApiEnvelope<T>;
    } catch {
      throw new FeedError('transient', `${path} answered with something that is not JSON`);
    }

    const problem = classifyErrors(body.errors);
    if (problem) throw problem;

    const total = body.paging?.total;
    return {
      items: Array.isArray(body.response) ? body.response : [],
      remainingToday,
      totalPages:
        typeof total === 'number' && Number.isSafeInteger(total) && total >= 0 ? total : null,
    };
  }
}
