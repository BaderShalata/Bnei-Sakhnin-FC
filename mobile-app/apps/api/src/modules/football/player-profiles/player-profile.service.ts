import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { ApiFootballClient } from '../feed/api-football.client';
import { countryCode } from '../feed/countries';
import { FEED_REF_PREFIX, feedId, feedRef } from '../feed/feed.mapping';

export interface ProfilePass {
  /** Teams whose season pages were read in full. */
  teams: number;
  /** Requests made to the provider. */
  requests: number;
  /** Players whose profile was stored or refreshed. */
  stored: number;
  /** Lineup players their team's pages did not list. */
  unlisted: number;
  /** Of those, how many were asked for one by one. */
  lookups: number;
  /** What the provider said is left today, or null when it was not asked. */
  remaining: number | null;
  /** Teams still waiting when the pass stopped. */
  more: boolean;
}

interface PendingTeam {
  team_ref: string;
  season_label: string;
  players: string[];
}

/**
 * Every lineup player's nationality, from the live data feed's season squad pages.
 *
 * A lineup names its players but says nothing about them. The provider's player pages do,
 * twenty players to a page, a team at a time: one team's season costs two or three requests,
 * where asking player by player would cost one each. So a team is read only when one of its
 * lineup players has no stored profile, and then every player it lists is kept for good
 * (FeedPlayerProfile), so the next lineup with the same players costs nothing.
 *
 * A player their team's pages leave out — gone before the provider listed the squad, or there
 * on trial — is asked for on their own, a request each, while the pass has lookups to spare:
 * the provider's own profile of such a player usually has the country the pages do not. One
 * still without a country is recorded as such, so the team is not read again on their account
 * for a month. Run by the feed scheduler, which owns the day's requests.
 */
@Injectable()
export class PlayerProfileService {
  private readonly logger = new Logger('PlayerProfiles');

  /** A season squad is two or three pages; past this, it is not one team's squad. */
  static readonly PAGE_CAP = 6;
  static readonly RECHECK_UNLISTED_MS = 30 * 24 * 3600 * 1000;

  /** Between pages, to be gentle with the provider. A property so tests need not wait. */
  pauseMs = 150;

  constructor(
    private readonly prisma: PrismaService,
    private readonly client: ApiFootballClient,
  ) {}

  /**
   * Read the season pages of up to `teams` teams with lineup players the club holds no
   * profile for, the most recently played first, stopping at the deadline between pages.
   */
  async syncPending(options: {
    teams: number;
    deadlineAt: number;
    now: Date;
    /** For a match whose season label does not say its year. */
    fallbackSeason: number;
    /** Players the pages leave out that may be asked for one by one, a request each. */
    lookups: number;
  }): Promise<ProfilePass> {
    const { now, deadlineAt } = options;
    const recheckBefore = new Date(now.getTime() - PlayerProfileService.RECHECK_UNLISTED_MS);
    const pending = await this.prisma.$queryRaw<PendingTeam[]>`
      SELECT t.external_ref AS team_ref, s.label AS season_label,
             array_agg(DISTINCT l.external_ref) AS players
      FROM match_lineup_entries l
      JOIN matches m ON m.id = l.match_id
      JOIN seasons s ON s.id = m.season_id
      JOIN teams t ON t.id = l.team_id
      LEFT JOIN feed_player_profiles p ON p.external_ref = l.external_ref
      WHERE l.external_ref IS NOT NULL
        AND t.external_ref LIKE ${`${FEED_REF_PREFIX}%`}
        AND (p.external_ref IS NULL
             OR (p.listed = false AND p.nationality IS NULL AND p.checked_at < ${recheckBefore}))
      GROUP BY t.external_ref, s.label
      ORDER BY max(m.kickoff_at) DESC
      LIMIT ${options.teams + 1}`;

    const pass: ProfilePass = {
      teams: 0,
      requests: 0,
      stored: 0,
      unlisted: 0,
      lookups: 0,
      remaining: null,
      more: pending.length > options.teams,
    };
    const unknownCountries = new Set<string>();

    for (const row of pending.slice(0, options.teams)) {
      if (pass.requests > 0 && Date.now() > deadlineAt) {
        pass.more = true;
        break;
      }
      const teamId = feedId(row.team_ref);
      if (teamId === null) continue;
      const season = Number(
        /^(\d{4})\//.exec(row.season_label)?.[1] ?? options.fallbackSeason,
      );

      const listed = new Map<string, string | null>();
      let complete = true;
      for (let page = 1, pages = 1; page <= pages; page += 1) {
        if (page > 1) {
          if (Date.now() > deadlineAt) {
            complete = false;
            break;
          }
          await new Promise((resolve) => setTimeout(resolve, this.pauseMs));
        }
        const res = await this.client.teamPlayers(teamId, season, page);
        pass.requests += 1;
        pass.remaining = res.remainingToday ?? pass.remaining;
        for (const item of res.items) {
          const id = item.player?.id;
          if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0) continue;
          const nationality = item.player.nationality?.trim().slice(0, 80) || null;
          listed.set(feedRef(id), nationality);
          if (nationality && !countryCode(nationality)) unknownCountries.add(nationality);
        }
        pages = Math.min(res.totalPages ?? 1, PlayerProfileService.PAGE_CAP);
      }

      const writes = [...listed].map(([externalRef, nationality]) =>
        this.prisma.feedPlayerProfile.upsert({
          where: { externalRef },
          create: { externalRef, nationality, listed: true, checkedAt: now },
          // A page that leaves a player's country out does not erase one already known.
          update: nationality
            ? { nationality, listed: true, checkedAt: now }
            : { listed: true, checkedAt: now },
        }),
      );
      // Only a team read to its last page can say a player is not on it.
      const missing = complete ? row.players.filter((ref) => !listed.has(ref)) : [];
      const found = new Map<string, string>();
      for (const externalRef of missing) {
        const id = feedId(externalRef);
        if (id === null || pass.lookups >= options.lookups || Date.now() > deadlineAt)
          continue;
        await new Promise((resolve) => setTimeout(resolve, this.pauseMs));
        const res = await this.client.playerProfile(id);
        pass.requests += 1;
        pass.lookups += 1;
        pass.remaining = res.remainingToday ?? pass.remaining;
        const nationality = res.items[0]?.player?.nationality?.trim().slice(0, 80);
        if (!nationality) continue;
        found.set(externalRef, nationality);
        if (!countryCode(nationality)) unknownCountries.add(nationality);
      }
      for (const externalRef of missing) {
        const nationality = found.get(externalRef) ?? null;
        writes.push(
          this.prisma.feedPlayerProfile.upsert({
            where: { externalRef },
            create: { externalRef, nationality, listed: false, checkedAt: now },
            update: nationality
              ? { nationality, listed: false, checkedAt: now }
              : { listed: false, checkedAt: now },
          }),
        );
      }
      await this.prisma.$transaction(writes);
      pass.stored += listed.size;
      pass.unlisted += missing.length;
      if (complete) pass.teams += 1;
      else pass.more = true;
    }

    if (unknownCountries.size > 0) {
      this.logger.warn(
        { countries: [...unknownCountries] },
        'Nationalities the country table does not know; those players show no flag (feed/countries.ts)',
      );
    }
    return pass;
  }
}
