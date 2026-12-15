import { createHash } from 'node:crypto';
import { Injectable, Logger, Optional } from '@nestjs/common';
import type { MatchLineupEntry, Prisma, StandingRow } from '@prisma/client';

import { loadEnv } from '@/config/env';
import { PrismaService } from '@/shared/database/prisma.service';
import { uuidv7 } from '@/shared/database/uuid';
import { StorageService } from '../../media/storage.service';
import { isCrestSource, sniffCrestType, wantsHostedCrest } from '../crests/crest';
import { TeamCrestService } from '../crests/team-crest.service';
import { FEED_REF_PREFIX, sharesSurname } from '../feed/feed.mapping';
import { MatchChangesService } from '../live/match-changes.service';
import { ClubSiteDatabase } from './club-site-database';
import {
  CLUB_SITE_COPY_PREFIX,
  CLUB_SITE_IMAGE_HOSTS,
  CLUB_SITE_REF_PREFIX,
  SITE_COMPETITIONS,
  SITE_FIRST_TEAM,
  SITE_TEAM_SLUGS,
  appSeasonLabel,
  firstText,
  foldTeamName,
  recentFormFor,
  seasonWindow,
  siteHighlight,
  siteKickoff,
  siteLineup,
  siteMatchState,
  sitePlayer,
  siteRef,
  siteRoundLabel,
  siteSeasonCode,
  siteStanding,
  siteTeamNames,
  siteTeamStats,
  siteText,
  siteVenueName,
  shortNameFits,
  slugify,
  squadAdoptions,
  type FinishedResult,
  type Highlight,
  type LineupEntry,
  type Locale,
  type SquadPlayer,
  type TeamStats,
  type Localized,
} from './club-site.mapping';
import { sitePost, type Story, type StoryTranslation } from './club-site-news';
import {
  ClubSiteSource,
  type SiteLineupRows,
  type SiteMatch,
  type SiteStanding,
  type SiteTeam,
  type SiteTeamStats,
} from './club-site.source';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export interface ClubSiteMatchesSummary {
  /** This API's label for the season read, "2026/27". */
  season: string;
  created: number;
  updated: number;
  unchanged: number;
  /** Matches that could not be stored, such as a finished match without a score. */
  skipped: number;
  /** Table rows written or removed. */
  standings: number;
  /** Matches whose lineups were written. */
  lineups: number;
  /** Team statistics rows written. */
  stats: number;
}

export interface ClubSiteHighlightsSummary {
  created: number;
  updated: number;
  /** Highlights the website no longer shows, taken off the app's list. */
  unpublished: number;
  thumbnails: number;
  /** Highlights the app cannot show: no YouTube video, or no title. */
  skipped: number;
}

export interface ClubSiteNewsSummary {
  created: number;
  updated: number;
  /** Stories the website no longer shows, taken off the app's list. */
  unpublished: number;
  covers: number;
  /** Stories the app cannot show: no title in a language written in its own script. */
  skipped: number;
}

export interface ClubSiteSquadSummary {
  created: number;
  updated: number;
  /** Players the website no longer lists, taken off the app's squad. */
  deactivated: number;
  photos: number;
  /**
   * Players the website lists that the app cannot show: no name in a language written in its
   * own script, or a position the website files under "Other players".
   */
  skipped: number;
}

/** The match fields an import compares and writes. */
const matchSelect = {
  id: true,
  externalRef: true,
  seasonId: true,
  homeTeamId: true,
  awayTeamId: true,
  kickoffAt: true,
  status: true,
  minute: true,
  homeScore: true,
  awayScore: true,
  venueName: true,
  round: true,
  feedPausedAt: true,
} as const;

type MatchRow = Prisma.MatchGetPayload<{ select: typeof matchSelect }>;

/** One of our matches, and which website team plays on which side of it. */
interface Paired {
  id: string;
  homeTeamId: string;
  awayTeamId: string;
  homeExt: number;
  awayExt: number;
}

/**
 * How far from a website match an existing row of ours may be and still be taken for it: a
 * league postpones a match by weeks, not months. Only rows in the same competition, between
 * the same two clubs on the same sides, are considered, so a cup or friendly meeting with the
 * same opponent is never mistaken for the league match.
 */
const ADOPT_WINDOW_MS = 45 * DAY;

/** A match whose lineups and statistics may still be changing: in play, or played today. */
function inDetailWindow(m: SiteMatch, now: Date): boolean {
  if (m.status === 'LIVE') return true;
  const kickoff = m.kickoffAt.getTime();
  return kickoff <= now.getTime() + 15 * MINUTE && kickoff >= now.getTime() - 6 * HOUR;
}

/** Thumbnails copied from the website are stored under this prefix, and only those are ever replaced. */
const THUMB_PREFIX = CLUB_SITE_COPY_PREFIX;
const THUMB_MAX_BYTES = 5 * 1024 * 1024;
const THUMB_TYPES: ReadonlySet<string> = new Set(['image/jpeg', 'image/png', 'image/webp']);

/**
 * An image the backend may download for a highlight, a story or a player: https, on the
 * website's or YouTube's image host, or from the website's image resizer, which a player's
 * photo is read through at a phone's size (club-site.mapping.ts, `sitePlayer`).
 */
function isSiteImage(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  const host = parsed.hostname.toLowerCase();
  return (
    parsed.protocol === 'https:' &&
    parsed.username === '' &&
    parsed.password === '' &&
    parsed.port === '' &&
    (CLUB_SITE_IMAGE_HOSTS.includes(host) ||
      (host === 'sakhninfc.com' && parsed.pathname === '/_next/image'))
  );
}

/**
 * Writes the club website's football data into the tables the app already reads.
 *
 * Like the API-Football feed before it (feed/feed-import.service.ts), this is one more writer
 * of the football tables, not a second source the clients know about: every app and the admin
 * keep reading this API's own endpoints. What changes is where the data comes from — the
 * website's database (club-site.source.ts), which the website keeps in step with the Israel
 * Football Association's data service and its staff correct.
 *
 * **Rows that already exist.** Teams and competitions are matched to ours by the website's id
 * once linked, then by the slugs this API already uses (club-site.mapping.ts), then by name;
 * names and crests already set are never overwritten, and a club's missing languages are
 * added from the website's names. A website match takes over an existing row of ours — one the
 * API-Football feed or the seed wrote, or one staff entered — when it is between the same two
 * clubs on the same sides, in the same competition, within ADOPT_WINDOW_MS; the closest wins.
 *
 * **What a match keeps.** Its timeline is never touched: the website records no minute for a
 * goal or a card, so the events the API-Football feed stored for the season's earlier matches
 * stay, and a match without any shows its score and no timeline. A lineup is written only over
 * no lineup or one this importer wrote — the API-Football feed's lineups carry places on the
 * pitch and captains the website does not have. A match staff took over in the match console
 * keeps its schedule in step with the website, and nothing else.
 */
@Injectable()
export class ClubSiteImportService {
  private readonly logger = new Logger(ClubSiteImportService.name);
  private readonly env = loadEnv();

  /** How long one import may spend downloading crests before leaving the rest for the next. */
  private static readonly CREST_BUDGET_MS = 20_000;
  private static readonly THUMB_TIMEOUT_MS = 15_000;
  /** How long one news import may spend copying covers before leaving the rest for the next. */
  private static readonly COVER_BUDGET_MS = 60_000;
  /** The same for the squad's photos, a few dozen kilobytes each through the website's resizer. */
  private static readonly PHOTO_BUDGET_MS = 30_000;

  constructor(
    private readonly prisma: PrismaService,
    private readonly site: ClubSiteDatabase,
    private readonly source: ClubSiteSource,
    // Optional so that the importer runs without storage; it then hosts no crests and copies
    // no thumbnails.
    @Optional() private readonly crests?: TeamCrestService,
    @Optional() private readonly storage?: StorageService,
    // Optional for the same reason: without it, apps see a change at their next poll.
    @Optional() private readonly changes?: MatchChangesService,
  ) {}

  // -------------------------------------------------------------------------
  // Matches, the table, lineups and statistics
  // -------------------------------------------------------------------------

  /**
   * The club's season as the website has it.
   *
   * Lineups and statistics are read for the matches in play or played today, or for every
   * match of the season with `allDetails`; everything else is read every time. All of it is
   * read in one read-only transaction, so the table never comes from a different moment than
   * the scores.
   */
  async syncMatches(
    now: Date = new Date(),
    options: { allDetails?: boolean } = {},
  ): Promise<ClubSiteMatchesSummary> {
    const clubExt = this.env.CLUB_SITE_TEAM_ID;
    const leagueExt = this.env.CLUB_SITE_LEAGUE_ID;
    const code = siteSeasonCode(now);
    const window = seasonWindow(code);
    const label = appSeasonLabel(code);
    if (!window || !label) throw new Error(`Not a season code: ${code}`);

    const site = await this.site.read(async (db) => {
      const matches = await this.source.clubMatches(db, {
        clubExt,
        leagueExt,
        seasonCode: code,
        from: window.from,
        to: window.to,
      });
      const detail = matches
        .filter((m) => options.allDetails === true || inDetailWindow(m, now))
        .map((m) => m.ext);
      return {
        matches,
        detail,
        results: await this.source.leagueResults(db, { leagueExt, seasonCode: code }),
        standings: await this.source.standings(db, { leagueExt, seasonCode: code }),
        lineups: await this.source.lineups(db, detail),
        stats: await this.source.teamStats(db, detail),
      };
    });

    const run = new SiteRun(this.prisma, clubExt);
    const summary: ClubSiteMatchesSummary = {
      season: label,
      created: 0,
      updated: 0,
      unchanged: 0,
      skipped: 0,
      standings: 0,
      lineups: 0,
      stats: 0,
    };
    const paired = new Map<number, Paired>();
    /** Our matches this pass wrote to, for the apps watching them. */
    const changed = new Set<string>();
    let leagueSeasonId: string | null = null;

    for (const m of site.matches) {
      try {
        const competitionId = await run.competition(m.leagueExt, m.leagueName);
        const seasonId = await run.season(competitionId, label);
        if (m.leagueExt === leagueExt) leagueSeasonId = seasonId;
        const { outcome, match } = await this.upsertMatch(run, m, competitionId, seasonId);
        summary[outcome] += 1;
        if (match) paired.set(m.ext, match);
        if (match && (outcome === 'created' || outcome === 'updated')) changed.add(match.id);
      } catch (error) {
        // One malformed match must not cost the club the rest of its season.
        summary.skipped += 1;
        this.logger.warn({ err: error, siteMatch: m.ext }, 'Club website match not stored');
      }
    }

    // The league's season becomes the current one only once the website has its matches.
    // Until the new fixture list is out, last season stays current and its table stays on
    // screen, which is what StandingsService expects during the summer.
    if (leagueSeasonId) await this.markCurrent(leagueSeasonId);

    if (site.standings.length > 0) {
      const competitionId = await run.competition(leagueExt, null);
      const seasonId = await run.season(competitionId, label);
      summary.standings = await this.importStandings(
        run,
        seasonId,
        site.standings,
        site.results,
      );
    }

    const details = await this.importDetails(
      run,
      paired,
      site.detail,
      site.lineups,
      site.stats,
    );
    summary.lineups = details.lineups;
    summary.stats = details.stats;
    for (const id of details.changed) changed.add(id);

    // Before the crests, which may take a while to download: a goal is news now.
    await this.changes?.changed(changed);
    await this.hostCrests(run);
    return summary;
  }

  private async upsertMatch(
    run: SiteRun,
    m: SiteMatch,
    competitionId: string,
    seasonId: string,
  ): Promise<{ outcome: 'created' | 'updated' | 'unchanged' | 'skipped'; match?: Paired }> {
    if (!(m.kickoffAt instanceof Date) || Number.isNaN(m.kickoffAt.getTime())) {
      return { outcome: 'skipped' };
    }
    const kickoffAt = siteKickoff(m.kickoffAt, m.timeSet);
    const homeTeamId = await run.team(m.home);
    const awayTeamId = await run.team(m.away);
    if (homeTeamId === awayTeamId) return { outcome: 'skipped' };

    const ref = siteRef('match', m.ext);
    const existing =
      (await this.prisma.match.findUnique({
        where: { externalRef: ref },
        select: matchSelect,
      })) ?? (await this.adoptable(competitionId, homeTeamId, awayTeamId, kickoffAt));

    const state = siteMatchState(m);
    const schedule = {
      externalRef: ref,
      seasonId,
      homeTeamId,
      awayTeamId,
      kickoffAt,
      venueName: siteVenueName(m.stadium) ?? existing?.venueName ?? null,
      round: siteRoundLabel(m.stage, m.roundNumber, m.roundName) ?? existing?.round ?? null,
    };
    const pair = (id: string): Paired => ({
      id,
      homeTeamId,
      awayTeamId,
      homeExt: m.home.ext,
      awayExt: m.away.ext,
    });

    if (!existing) {
      if (!state) return { outcome: 'skipped' };
      const id = uuidv7();
      await this.prisma.match.create({ data: { id, ...schedule, ...state } });
      return { outcome: 'created', match: pair(id) };
    }

    const wanted = { ...schedule, ...(state && !existing.feedPausedAt ? state : {}) };
    if (!differs(existing, wanted)) return { outcome: 'unchanged', match: pair(existing.id) };

    if (existing.externalRef !== ref) {
      this.logger.log(
        { matchId: existing.id, was: existing.externalRef, siteMatch: m.ext },
        'A match now follows the club website',
      );
    }

    if (state && !existing.feedPausedAt) {
      // The result only while nobody has taken the match over. The match console's takeover
      // takes this row's lock, so the two cannot cross: if it got there first, this updates
      // nothing and the schedule alone is written below.
      const { count } = await this.prisma.match.updateMany({
        where: { id: existing.id, feedPausedAt: null },
        data: { ...wanted, version: { increment: 1 } },
      });
      if (count > 0) return { outcome: 'updated', match: pair(existing.id) };
    }
    await this.prisma.match.update({
      where: { id: existing.id },
      data: { ...schedule, version: { increment: 1 } },
    });
    return { outcome: 'updated', match: pair(existing.id) };
  }

  /** An existing match for a website match to take over; see the class comment. */
  private async adoptable(
    competitionId: string,
    homeTeamId: string,
    awayTeamId: string,
    kickoffAt: Date,
  ): Promise<MatchRow | null> {
    const candidates = await this.prisma.match.findMany({
      where: {
        homeTeamId,
        awayTeamId,
        season: { competitionId },
        kickoffAt: {
          gte: new Date(kickoffAt.getTime() - ADOPT_WINDOW_MS),
          lte: new Date(kickoffAt.getTime() + ADOPT_WINDOW_MS),
        },
        // Rows nobody else owns any more: entered by staff, seeded, or the old feed's.
        OR: [
          { externalRef: null },
          { externalRef: { startsWith: 'seed:' } },
          { externalRef: { startsWith: FEED_REF_PREFIX } },
        ],
      },
      select: matchSelect,
    });
    const gap = (row: MatchRow) => Math.abs(row.kickoffAt.getTime() - kickoffAt.getTime());
    return candidates.reduce<MatchRow | null>(
      (best, row) => (!best || gap(row) < gap(best) ? row : best),
      null,
    );
  }

  /**
   * Makes the league season current, and nothing else. One current season across every
   * competition, as FeedImportService.markCurrent explains.
   */
  private async markCurrent(seasonId: string): Promise<void> {
    const current = await this.prisma.season.findUnique({
      where: { id: seasonId },
      select: { isCurrent: true },
    });
    const others = await this.prisma.season.count({
      where: { isCurrent: true, id: { not: seasonId } },
    });
    if (current?.isCurrent && others === 0) return;
    await this.prisma.$transaction([
      this.prisma.season.updateMany({
        where: { isCurrent: true, id: { not: seasonId } },
        data: { isCurrent: false },
      }),
      this.prisma.season.update({ where: { id: seasonId }, data: { isCurrent: true } }),
    ]);
  }

  /**
   * The website's table, as it shows it. Only rows that changed are written, so a pass every
   * half minute through a match leaves the table's rows alone until a goal moves them.
   */
  private async importStandings(
    run: SiteRun,
    seasonId: string,
    rows: readonly SiteStanding[],
    results: readonly FinishedResult[],
  ): Promise<number> {
    const teamIds = new Map<number, string>();
    for (const row of rows) teamIds.set(row.teamExt, await run.team(row.team));

    const current = await this.prisma.standingRow.findMany({ where: { seasonId } });
    const byTeam = new Map(current.map((r) => [r.teamId, r]));
    const ours = new Set(teamIds.values());

    const writes: Prisma.PrismaPromise<unknown>[] = [];
    const stale = current.filter((r) => !ours.has(r.teamId)).map((r) => r.id);
    if (stale.length > 0) {
      writes.push(this.prisma.standingRow.deleteMany({ where: { id: { in: stale } } }));
    }
    for (const row of rows) {
      const teamId = teamIds.get(row.teamExt)!;
      const values = siteStanding(row, recentFormFor(row.teamExt, results));
      const before = byTeam.get(teamId);
      if (before && sameStanding(before, values)) continue;
      writes.push(
        this.prisma.standingRow.upsert({
          where: { seasonId_teamId: { seasonId, teamId } },
          update: values,
          create: { id: uuidv7(), seasonId, teamId, ...values },
        }),
      );
    }
    if (writes.length > 0) await this.prisma.$transaction(writes);
    return writes.length;
  }

  private async importDetails(
    run: SiteRun,
    paired: ReadonlyMap<number, Paired>,
    detail: readonly number[],
    lineupRows: readonly SiteLineupRows[],
    statRows: readonly SiteTeamStats[],
  ): Promise<{ lineups: number; stats: number; changed: string[] }> {
    const lineupsBy = groupBy(lineupRows, (r) => r.matchExt);
    const statsBy = groupBy(statRows, (r) => r.matchExt);
    const clubTeamId = await run.clubTeamId();
    const done = { lineups: 0, stats: 0, changed: [] as string[] };

    for (const ext of detail) {
      const match = paired.get(ext);
      if (!match) continue;
      const entries = siteLineup(lineupsBy.get(ext) ?? []);
      const stats = statsBy.get(ext) ?? [];
      if (entries.length === 0 && stats.length === 0) continue;

      const ourTeam = (teamExt: number): string | null =>
        teamExt === match.homeExt
          ? match.homeTeamId
          : teamExt === match.awayExt
            ? match.awayTeamId
            : null;
      const squad = await run.squadLinks(
        clubTeamId,
        entries.filter((e) => clubTeamId !== null && ourTeam(e.teamExt) === clubTeamId),
      );

      try {
        const result = await this.prisma.$transaction(
          async (tx) => {
            // Lock the row and re-check, as the API-Football feed does: a takeover in the
            // match console takes the same lock, so the two never interleave.
            const locked = await tx.$queryRaw<{ feed_paused_at: Date | null }[]>`
              SELECT feed_paused_at FROM matches WHERE id = ${match.id}::uuid FOR UPDATE`;
            if (locked.length === 0 || locked[0]!.feed_paused_at) {
              return { lineup: false, stats: 0 };
            }
            const lineup = await this.syncLineup(tx, match.id, entries, ourTeam, squad);
            const written = await this.syncStats(tx, match.id, stats, ourTeam);
            return { lineup, stats: written };
          },
          { timeout: 15_000 },
        );
        if (result.lineup) done.lineups += 1;
        done.stats += result.stats;
        if (result.lineup || result.stats > 0) done.changed.push(match.id);
      } catch (error) {
        this.logger.warn({ err: error, matchId: match.id }, 'Club website lineups not stored');
      }
    }
    return done;
  }

  private async syncLineup(
    tx: Prisma.TransactionClient,
    matchId: string,
    entries: readonly LineupEntry[],
    ourTeam: (teamExt: number) => string | null,
    squad: ReadonlyMap<number, string>,
  ): Promise<boolean> {
    // Nothing yet is not "nobody is playing": the website has a lineup once the match starts.
    if (entries.length === 0) return false;

    const current = await tx.matchLineupEntry.findMany({ where: { matchId } });
    // Another source's lineup stays: the API-Football feed's has places and captains.
    if (!current.every((e) => e.externalRef?.startsWith(CLUB_SITE_REF_PREFIX) === true)) {
      return false;
    }

    const rows = entries
      .map((e) => {
        const teamId = ourTeam(e.teamExt);
        if (!teamId) return null;
        const playerId = e.playerExt !== null ? (squad.get(e.playerExt) ?? null) : null;
        return {
          teamId,
          playerId,
          // A squad player's name comes from the squad, in the reader's language.
          playerName: playerId ? null : e.name,
          squadNumber: e.number,
          isStarting: e.isStarting,
          isCaptain: false,
          position: e.position,
          grid: null,
          // Every row carries one, so the next run knows the lineup is this importer's.
          externalRef: siteRef('player', e.playerExt ?? 'unknown'),
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    if (lineupSignature(current) === lineupSignature(rows)) return false;
    await tx.matchLineupEntry.deleteMany({ where: { matchId } });
    await tx.matchLineupEntry.createMany({
      data: rows.map((r) => ({ id: uuidv7(), matchId, ...r })),
    });
    return true;
  }

  private async syncStats(
    tx: Prisma.TransactionClient,
    matchId: string,
    stats: readonly SiteTeamStats[],
    ourTeam: (teamExt: number) => string | null,
  ): Promise<number> {
    if (stats.length === 0) return 0;
    const current = await tx.matchTeamStats.findMany({ where: { matchId } });
    let written = 0;
    for (const row of stats) {
      const teamId = ourTeam(row.teamExt);
      if (!teamId) continue;
      const values = siteTeamStats(row);
      const before = current.find((s) => s.teamId === teamId);
      if (
        before &&
        (Object.keys(values) as (keyof TeamStats)[]).every((k) => before[k] === values[k])
      ) {
        continue;
      }
      await tx.matchTeamStats.upsert({
        where: { matchId_teamId: { matchId, teamId } },
        update: values,
        create: { matchId, teamId, ...values },
      });
      written += 1;
    }
    return written;
  }

  /**
   * The club's own copies of the logos an import met. A failure leaves the team without a
   * crest, never with the website's URL, and the next import retries. Bounded in time, so a
   * slow image host cannot hold the pass.
   */
  private async hostCrests(run: SiteRun): Promise<void> {
    if (!this.crests || run.crestsToHost.size === 0) return;
    const deadline = Date.now() + ClubSiteImportService.CREST_BUDGET_MS;
    for (const [teamId, logo] of run.crestsToHost) {
      if (Date.now() > deadline) break;
      try {
        await this.crests.assign(teamId, logo);
      } catch (error) {
        this.logger.warn(
          { err: error, teamId },
          'Team crest not hosted; the next import retries',
        );
      }
    }
  }

  // -------------------------------------------------------------------------
  // Highlights
  // -------------------------------------------------------------------------

  /**
   * The website's public highlights as published videos, newest first like the website's
   * page. One the website stops showing is unpublished here, not deleted, and comes back if
   * the website shows it again.
   *
   * The website wins for what it has: a video's link, length, date and featured flag, and its
   * title in each language the website has one for. A title in another language, a
   * description, or a thumbnail an editor added in this API's admin is kept.
   */
  async syncHighlights(): Promise<ClubSiteHighlightsSummary> {
    const rows = await this.site.read((db) => this.source.highlights(db));
    const summary: ClubSiteHighlightsSummary = {
      created: 0,
      updated: 0,
      unpublished: 0,
      thumbnails: 0,
      skipped: 0,
    };

    const highlights: Highlight[] = [];
    for (const row of rows) {
      const highlight = siteHighlight(row);
      if (highlight) highlights.push(highlight);
      else summary.skipped += 1;
    }

    const existing = await this.prisma.video.findMany({
      where: { externalRef: { startsWith: siteRef('highlight', '') } },
      include: { translations: true },
    });
    const byRef = new Map(existing.map((v) => [v.externalRef!, v]));

    for (const h of highlights) {
      try {
        const before = byRef.get(h.ref);
        const fields = {
          status: 'published' as const,
          publishedAt: h.publishedAt,
          sourceUrl: h.sourceUrl,
          durationSeconds: h.durationSeconds,
          isFeatured: h.isFeatured,
        };
        let video: { id: string; thumbnailImageId: string | null };

        if (!before) {
          const id = uuidv7();
          await this.prisma.video.create({
            data: {
              id,
              externalRef: h.ref,
              ...fields,
              translations: {
                create: Object.entries(h.titles).map(([locale, title]) => ({ locale, title })),
              },
            },
          });
          video = { id, thumbnailImageId: null };
          summary.created += 1;
        } else {
          video = before;
          const changedFields =
            before.status !== fields.status ||
            before.publishedAt?.getTime() !== fields.publishedAt.getTime() ||
            before.sourceUrl !== fields.sourceUrl ||
            before.durationSeconds !== fields.durationSeconds ||
            before.isFeatured !== fields.isFeatured;
          const titles = Object.entries(h.titles).filter(
            ([locale, title]) =>
              before.translations.find((t) => t.locale === locale)?.title !== title,
          );
          if (changedFields || titles.length > 0) {
            await this.prisma.$transaction([
              this.prisma.video.update({ where: { id: before.id }, data: fields }),
              ...titles.map(([locale, title]) =>
                this.prisma.videoTranslation.upsert({
                  where: { videoId_locale: { videoId: before.id, locale } },
                  update: { title },
                  create: { videoId: before.id, locale, title },
                }),
              ),
            ]);
            summary.updated += 1;
          }
        }

        if (await this.ensureThumbnail(video, h)) summary.thumbnails += 1;
      } catch (error) {
        this.logger.warn(
          { err: error, highlight: h.ref },
          'Club website highlight not stored',
        );
      }
    }

    const shown = new Set(highlights.map((h) => h.ref));
    const gone = existing.filter(
      (v) => v.status === 'published' && !shown.has(v.externalRef!),
    );
    if (gone.length > 0) {
      const { count } = await this.prisma.video.updateMany({
        where: { id: { in: gone.map((v) => v.id) } },
        data: { status: 'draft' },
      });
      summary.unpublished = count;
    }
    return summary;
  }

  // -------------------------------------------------------------------------
  // News
  // -------------------------------------------------------------------------

  /**
   * The website's published stories as published articles, so the app's home page and news
   * list carry the stories the website does. One the website stops showing is unpublished
   * here, not deleted, and comes back if the website shows it again.
   *
   * The website wins for what it has: each language's title, summary and text, the date, the
   * featured flag, the category and the cover. A language the website does not have, which an
   * editor added in this API's admin, is kept, and so is a cover an editor set here. An article
   * an editor deleted in this API's admin stays deleted: that was a decision about the app.
   *
   * A new article keeps the slug it is given, so a link to it keeps working when the story's
   * title is corrected on the website.
   */
  async syncNews(): Promise<ClubSiteNewsSummary> {
    const rows = await this.site.read((db) => this.source.posts(db));
    const summary: ClubSiteNewsSummary = {
      created: 0,
      updated: 0,
      unpublished: 0,
      covers: 0,
      skipped: 0,
    };

    const stories: Story[] = [];
    for (const row of rows) {
      const story = sitePost(row);
      if (story) stories.push(story);
      else summary.skipped += 1;
    }

    const existing = await this.prisma.article.findMany({
      where: { externalRef: { startsWith: siteRef('post', '') } },
      include: { translations: true },
    });
    const byRef = new Map(existing.map((a) => [a.externalRef!, a]));
    const categories = new Map<string, string>();
    const coversUntil = Date.now() + ClubSiteImportService.COVER_BUDGET_MS;

    for (const s of stories) {
      try {
        const before = byRef.get(s.ref);
        if (before?.deletedAt) continue;
        const fields = {
          status: 'published' as const,
          publishedAt: s.publishedAt,
          isFeatured: s.isFeatured,
          categoryId: s.category ? await this.storyCategory(s.category, categories) : null,
        };
        const translations = Object.entries<StoryTranslation>(s.translations);
        let article: { id: string; coverImageId: string | null };

        if (!before) {
          const id = uuidv7();
          await this.prisma.article.create({
            data: {
              id,
              externalRef: s.ref,
              slug: await this.freeSlug(s.slug, id),
              ...fields,
              translations: {
                create: translations.map(([locale, t]) => ({ locale, ...t })),
              },
            },
          });
          article = { id, coverImageId: null };
          summary.created += 1;
        } else {
          article = before;
          const changedFields =
            before.status !== fields.status ||
            before.publishedAt?.getTime() !== fields.publishedAt.getTime() ||
            before.isFeatured !== fields.isFeatured ||
            before.categoryId !== fields.categoryId;
          const changed = translations.filter(([locale, t]) => {
            const was = before.translations.find((x) => x.locale === locale);
            return (
              !was || was.title !== t.title || was.summary !== t.summary || was.body !== t.body
            );
          });
          if (changedFields || changed.length > 0) {
            await this.prisma.$transaction([
              // A new version, so an editor who opened the article in this API's admin before
              // the website changed it is told, rather than saving over the website's text.
              this.prisma.article.update({
                where: { id: before.id },
                data: { ...fields, version: { increment: 1 } },
              }),
              ...changed.map(([locale, t]) =>
                this.prisma.articleTranslation.upsert({
                  where: { articleId_locale: { articleId: before.id, locale } },
                  update: t,
                  create: { articleId: before.id, locale, ...t },
                }),
              ),
            ]);
            summary.updated += 1;
          }
        }

        // The first import of a long news archive copies many covers: the rest wait for the
        // next pass rather than holding this one past its lock.
        if (Date.now() < coversUntil && (await this.ensureCover(article, s))) {
          summary.covers += 1;
        }
      } catch (error) {
        this.logger.warn({ err: error, story: s.ref }, 'Club website story not stored');
      }
    }

    const shown = new Set(stories.map((s) => s.ref));
    const gone = existing.filter(
      (a) => a.status === 'published' && !a.deletedAt && !shown.has(a.externalRef!),
    );
    if (gone.length > 0) {
      const { count } = await this.prisma.article.updateMany({
        where: { id: { in: gone.map((a) => a.id) } },
        data: { status: 'draft', version: { increment: 1 } },
      });
      summary.unpublished = count;
    }
    return summary;
  }

  /** The website's category as ours: the one with the same slug, created with its names if none. */
  private async storyCategory(
    category: NonNullable<Story['category']>,
    known: Map<string, string>,
  ): Promise<string> {
    const cached = known.get(category.slug);
    if (cached) return cached;
    const row = await this.prisma.category.findUnique({
      where: { slug: category.slug },
      select: { id: true },
    });
    let id = row?.id;
    if (!id) {
      id = uuidv7();
      await this.prisma.category.create({
        data: {
          id,
          slug: category.slug,
          translations: {
            create: Object.entries(category.names).map(([locale, name]) => ({ locale, name })),
          },
        },
      });
    }
    known.set(category.slug, id);
    return id;
  }

  /** `slug`, or `slug` with the article's id at its end if one of the club's own has it. */
  private async freeSlug(slug: string, id: string): Promise<string> {
    const taken = await this.prisma.article.findUnique({
      where: { slug },
      select: { id: true },
    });
    return taken ? `${slug}-${id.slice(-8)}` : slug;
  }

  // -------------------------------------------------------------------------
  // The squad
  // -------------------------------------------------------------------------

  /**
   * The first team as the website's Players page lists it, so the app's squad and each player's
   * page show the players the website does, with its numbers, positions, photos and season
   * figures.
   *
   * **One row per website player**, found by the website's id (players.club_site_id). The first
   * time the website lists a player, one already here becomes theirs when their names agree
   * (`squadAdoptions`, never by shirt number alone), keeping the slug, followers and poll
   * history they have; otherwise the player is created, with a slug from their English name.
   * Every such match is logged as a warning, for the club's staff to check.
   *
   * **The website is the source of truth** for a player it lists, from the pass that links them
   * on: the shirt number, position and detailed position, date of birth, height, nationality,
   * each language's biography, and the season's appearances, goals and assists are the
   * website's, and one it has none of is cleared rather than left as it was. Each language's
   * full name is the website's where it has one; a language it has no name in is kept, and so
   * is a short name the club chose that still belongs to the full name. The website's photo
   * replaces even one an editor uploaded in this API's admin (that upload is left in storage,
   * never deleted); a player the website shows no photo of loses the copy of an earlier one,
   * but keeps an editor's own upload. Each country's name is copied as the website writes it.
   * A player is written only over the version this pass read, so an editor's save made while
   * the pass ran is never written over: the next pass brings the player back in line.
   *
   * **Leaving.** Every player of the club's the website does not list is made inactive, never
   * deleted: supporters follow them and polls name them. That is a linked player the website
   * stops listing, who comes back if the website lists them again, and a player entered here
   * that no player of the website's took over, so the app's squad is the website's. If the
   * website lists nobody at all, nothing changes: an empty first team is far likelier a read
   * gone wrong than a club without players.
   */
  async syncPlayers(): Promise<ClubSiteSquadSummary> {
    const clubExt = this.env.CLUB_SITE_TEAM_ID;
    const { season, excludedPlayerIds } = SITE_FIRST_TEAM;
    const { rows, stats } = await this.site.read(async (db) => {
      const rows = await this.source.players(db, {
        clubExt,
        season,
        excludedIds: excludedPlayerIds,
      });
      const stats = await this.source.playerSeasonStats(db, {
        playerIds: rows.map((r) => r.id),
        season,
        clubExt,
      });
      return { rows, stats };
    });
    const summary: ClubSiteSquadSummary = {
      created: 0,
      updated: 0,
      deactivated: 0,
      photos: 0,
      skipped: 0,
    };

    if (rows.length === 0) {
      this.logger.warn(
        { season },
        'The club website lists no first-team players; the squad is left as it is',
      );
      return summary;
    }
    const club = await this.prisma.team.findFirst({
      where: { isClub: true },
      select: { id: true },
    });
    if (!club) {
      this.logger.warn("No club team to hold the squad; the website's players are not stored");
      return summary;
    }

    const players: SquadPlayer[] = [];
    for (const row of rows) {
      const player = sitePlayer(row, stats.get(row.id));
      if (player) {
        players.push(player);
        continue;
      }
      summary.skipped += 1;
      // A warning: the website shows them, under "Other players", and the app does not.
      this.logger.warn(
        { clubSitePlayer: row.id, role: row.role, position: row.positionPrimary },
        'A player the club website lists is left out of the squad: no position the app groups, or no name',
      );
    }
    this.warnSharedShirts(players);
    await this.storeCountryNames(players);

    const ours = await this.prisma.player.findMany({
      where: { OR: [{ teamId: club.id }, { clubSiteId: { not: null } }] },
      include: { translations: true },
    });
    const linked = new Map(ours.flatMap((p) => (p.clubSiteId ? [[p.clubSiteId, p]] : [])));
    const adoptions = squadAdoptions(
      players.filter((p) => !linked.has(p.clubSiteId)),
      ours
        .filter((p) => p.clubSiteId === null && p.teamId === club.id)
        .map((p) => ({
          id: p.id,
          isActive: p.isActive,
          squadNumber: p.squadNumber,
          fullNames: p.translations.map((t) => t.fullName),
        })),
    );
    const photosUntil = Date.now() + ClubSiteImportService.PHOTO_BUDGET_MS;

    for (const p of players) {
      try {
        const adoptedId = linked.has(p.clubSiteId) ? undefined : adoptions.get(p.clubSiteId);
        const before =
          linked.get(p.clubSiteId) ??
          ours.find((o) => adoptedId !== undefined && o.id === adoptedId);
        let player: { id: string; photoAssetId: string | null };

        if (!before) {
          const id = uuidv7();
          await this.prisma.player.create({
            data: {
              id,
              slug: await this.freePlayerSlug(p.slug, id),
              teamId: club.id,
              clubSiteId: p.clubSiteId,
              squadNumber: p.squadNumber,
              position: p.position,
              detailedPosition: p.detailedPosition,
              dateOfBirth: p.dateOfBirth,
              heightCm: p.heightCm,
              nationality: p.nationality,
              appearances: p.appearances,
              goals: p.goals,
              assists: p.assists,
              translations: {
                create: Object.entries(p.names).map(([locale, name]) => ({
                  locale,
                  fullName: name.fullName,
                  shortName: name.shortName,
                  biography: p.biographies[locale as Locale] ?? null,
                })),
              },
            },
          });
          player = { id, photoAssetId: null };
          summary.created += 1;
        } else {
          player = before;
          if (adoptedId) {
            // A warning, for the club's staff to check: from now on the row is the website
            // player's, with the page, followers and poll history it had.
            this.logger.warn(
              {
                playerId: before.id,
                slug: before.slug,
                names: before.translations.map((t) => t.fullName),
                clubSitePlayer: p.clubSiteId,
                clubSiteNames: p.fullNames,
              },
              "A squad player matched by name to the club website's",
            );
          }
          const outcome = await this.updateSquadPlayer(before, p, club.id);
          if (outcome === 'updated') summary.updated += 1;
          // Changed by an editor since this pass read it: the photo too waits for the next.
          if (outcome === 'stale') continue;
        }

        // The first read copies every photo: the rest wait for the next pass rather than
        // holding this one past its lock.
        if (Date.now() < photosUntil && (await this.ensurePlayerPhoto(player, p))) {
          summary.photos += 1;
        }
      } catch (error) {
        this.logger.warn(
          { err: error, clubSitePlayer: p.clubSiteId },
          'Club website player not stored',
        );
      }
    }

    // Every player the website lists counts as listed, the ones the app cannot show included:
    // they are left as they were rather than taken off. Every other player of the club's goes,
    // a player entered here included, so the squad is the website's; but not one of ours this
    // pass matched to a website player, even if writing them failed: the next pass writes them.
    const listed = new Set(rows.map((r) => r.id));
    const takenOver = new Set(adoptions.values());
    const gone = ours.filter(
      (p) =>
        p.isActive &&
        (p.clubSiteId !== null
          ? !listed.has(p.clubSiteId)
          : p.teamId === club.id && !takenOver.has(p.id)),
    );
    if (gone.length > 0) {
      const { count } = await this.prisma.player.updateMany({
        where: { id: { in: gone.map((p) => p.id) }, isActive: true },
        data: { isActive: false, version: { increment: 1 } },
      });
      summary.deactivated = count;
    }
    return summary;
  }

  /**
   * A website player's row brought in line with the website, which is the source of truth for
   * them (see syncPlayers): what it has replaces ours, and what it does not have is cleared,
   * except a language's name, which a player cannot be without. 'stale' when the row changed
   * since this pass read it, and nothing was written.
   */
  private async updateSquadPlayer(
    before: Prisma.PlayerGetPayload<{ include: { translations: true } }>,
    p: SquadPlayer,
    teamId: string,
  ): Promise<'updated' | 'unchanged' | 'stale'> {
    const fields = {
      clubSiteId: p.clubSiteId,
      teamId,
      isActive: true,
      position: p.position,
      detailedPosition: p.detailedPosition,
      squadNumber: p.squadNumber,
      dateOfBirth: p.dateOfBirth,
      heightCm: p.heightCm,
      nationality: p.nationality,
      appearances: p.appearances,
      goals: p.goals,
      assists: p.assists,
    };
    const changedFields =
      before.clubSiteId !== fields.clubSiteId ||
      before.teamId !== fields.teamId ||
      before.isActive !== fields.isActive ||
      before.position !== fields.position ||
      before.detailedPosition !== fields.detailedPosition ||
      before.squadNumber !== fields.squadNumber ||
      before.dateOfBirth?.getTime() !== fields.dateOfBirth?.getTime() ||
      before.heightCm !== fields.heightCm ||
      before.nationality !== fields.nationality ||
      before.appearances !== fields.appearances ||
      before.goals !== fields.goals ||
      before.assists !== fields.assists;

    // Each language the player has here or the website names them in, or writes a biography
    // in: the website's biography in it, or none.
    const locales = new Set<string>([
      ...before.translations.map((t) => t.locale),
      ...Object.keys(p.names),
      ...Object.keys(p.biographies),
    ]);
    const translations: {
      locale: string;
      fullName: string;
      shortName: string;
      biography: string | null;
    }[] = [];
    for (const locale of locales) {
      const was = before.translations.find((t) => t.locale === locale);
      const name = p.names[locale as Locale];
      if (!name && !was) continue; // A biography with no name to file it under.
      const fullName = name?.fullName ?? was!.fullName;
      const shortName =
        name && !(was && shortNameFits(name.fullName, was.shortName))
          ? name.shortName
          : was!.shortName;
      const biography = p.biographies[locale as Locale] ?? null;
      if (
        !was ||
        was.fullName !== fullName ||
        was.shortName !== shortName ||
        was.biography !== biography
      ) {
        translations.push({ locale, fullName, shortName, biography });
      }
    }

    if (!changedFields && translations.length === 0) return 'unchanged';
    const written = await this.prisma.$transaction(async (tx) => {
      // Only over the version this pass read. An editor who saved the player since keeps the
      // save until the next pass reads it, rather than losing it to what this pass worked out
      // from the row before it. A new version, so an editor who opened the player in this
      // API's admin before the website changed them is told, rather than saving over it.
      const { count } = await tx.player.updateMany({
        where: { id: before.id, version: before.version },
        data: { ...fields, version: { increment: 1 } },
      });
      if (count === 0) return false;
      for (const { locale, ...t } of translations) {
        await tx.playerTranslation.upsert({
          where: { playerId_locale: { playerId: before.id, locale } },
          update: t,
          create: { playerId: before.id, locale, ...t },
        });
      }
      return true;
    });
    if (!written) {
      this.logger.log(
        { playerId: before.id, clubSitePlayer: p.clubSiteId },
        'A squad player changed while the club website was read; the next pass brings them in line',
      );
    }
    return written ? 'updated' : 'stale';
  }

  /**
   * A warning naming the players the website gives one shirt number, for the club's staff to
   * correct there: the squad shows them all, as the website does, but a lineup tells its
   * players apart by number, and the admin cannot give either of them another.
   */
  private warnSharedShirts(players: readonly SquadPlayer[]): void {
    const shirts = groupBy(
      players.filter((p) => p.squadNumber !== null),
      (p) => p.squadNumber!,
    );
    for (const [squadNumber, wearers] of shirts) {
      if (wearers.length < 2) continue;
      this.logger.warn(
        {
          squadNumber,
          players: wearers.map((p) => ({
            clubSitePlayer: p.clubSiteId,
            name: firstText(p.fullNames),
          })),
        },
        'The club website gives more than one of its players the same shirt number',
      );
    }
  }

  /**
   * Each country the website's players play for, by name in each language as the website writes
   * it, so a player's nationality can be shown by name (squad.service.ts). Written only when
   * the website's names differ from the ones stored.
   */
  private async storeCountryNames(players: readonly SquadPlayer[]): Promise<void> {
    const names = new Map<string, Localized>();
    for (const p of players) {
      if (p.nationality && firstText(p.nationalityNames))
        names.set(p.nationality, p.nationalityNames);
    }
    if (names.size === 0) return;
    try {
      const stored = new Map(
        (
          await this.prisma.country.findMany({ where: { code: { in: [...names.keys()] } } })
        ).map((c) => [c.code, c]),
      );
      for (const [code, n] of names) {
        const values = { nameAr: n.ar ?? null, nameHe: n.he ?? null, nameEn: n.en ?? null };
        const was = stored.get(code);
        if (
          was &&
          was.nameAr === values.nameAr &&
          was.nameHe === values.nameHe &&
          was.nameEn === values.nameEn
        ) {
          continue;
        }
        await this.prisma.country.upsert({
          where: { code },
          update: values,
          create: { code, ...values },
        });
      }
    } catch (error) {
      // The players matter more than their countries' names: those wait for the next pass.
      this.logger.warn({ err: error }, "Countries' names from the club website not stored");
    }
  }

  /** `slug`, or `slug` with the player's id at its end if another player has it. */
  private async freePlayerSlug(slug: string, id: string): Promise<string> {
    const taken = await this.prisma.player.findUnique({
      where: { slug },
      select: { id: true },
    });
    return taken ? `${slug}-${id.slice(-8)}` : slug;
  }

  /**
   * The club's copy of a player's photo, as the website's Players page picks it. Unlike a
   * story's cover, it replaces a photo an editor uploaded here: the squad shows the website's
   * photos wherever the website has one. Where it has none, a copy of an earlier one is taken
   * off the player, and an editor's own upload is kept.
   */
  private async ensurePlayerPhoto(
    player: { id: string; photoAssetId: string | null },
    p: SquadPlayer,
  ): Promise<boolean> {
    if (p.photoSources.length === 0) return this.dropPlayerPhotoCopy(player);
    if (!p.photoSources.some(isSiteImage)) {
      // The website shows it, from wherever its editors typed; the backend downloads only
      // from the hosts it trusts, so the player keeps the photo they have until the website's
      // staff upload it to the website's own media server.
      this.logger.warn(
        { playerId: player.id, clubSitePlayer: p.clubSiteId, sources: p.photoSources },
        "A player's photo on the club website is on a host the backend does not copy from",
      );
      return false;
    }
    return this.ensureSiteImage(
      player.photoAssetId,
      p.photoSources,
      p.fullNames,
      (assetId) =>
        this.prisma.player.update({
          where: { id: player.id },
          // A new version, as for the website's other changes.
          data: { photoAssetId: assetId, version: { increment: 1 } },
        }),
      { playerId: player.id },
      { replaceUploads: true },
    );
  }

  /**
   * A player the website shows no photo of, without the copy of the one it showed before, which
   * is deleted once nothing else shows it. A photo an editor uploaded here is not the website's,
   * and stays. True when the player's photo changed.
   */
  private async dropPlayerPhotoCopy(player: {
    id: string;
    photoAssetId: string | null;
  }): Promise<boolean> {
    if (!player.photoAssetId) return false;
    const current = await this.prisma.mediaAsset.findUnique({
      where: { id: player.photoAssetId },
      select: { id: true, storageKey: true },
    });
    if (!current?.storageKey.startsWith(THUMB_PREFIX)) return false;
    // Only while the player still shows it: an editor may have given them a photo since.
    const { count } = await this.prisma.player.updateMany({
      where: { id: player.id, photoAssetId: current.id },
      data: { photoAssetId: null, version: { increment: 1 } },
    });
    if (count === 0) return false;
    await this.dropThumbnail(current);
    return true;
  }

  /** The club's copy of a story's picture, as the website picks it. */
  private ensureCover(
    article: { id: string; coverImageId: string | null },
    s: Story,
  ): Promise<boolean> {
    return this.ensureSiteImage(
      article.coverImageId,
      s.coverSources,
      s.titles,
      (assetId) =>
        this.prisma.article.update({
          where: { id: article.id },
          data: { coverImageId: assetId },
        }),
      { articleId: article.id },
    );
  }

  /**
   * The club's copy of a highlight's picture: the cover the website's staff chose, or else
   * YouTube's. A picture an editor set in this API's admin is never replaced.
   */
  private ensureThumbnail(
    video: { id: string; thumbnailImageId: string | null },
    h: Highlight,
  ): Promise<boolean> {
    return this.ensureSiteImage(
      video.thumbnailImageId,
      h.thumbnailSources,
      h.titles,
      (assetId) =>
        this.prisma.video.update({
          where: { id: video.id },
          data: { thumbnailImageId: assetId },
        }),
      { videoId: video.id },
    );
  }

  /**
   * The club's copy of a picture from the website, for a row that shows it: downloaded by the
   * backend once and served from this API's storage, like every other image the app shows.
   * `use` points the row at the copy. A picture that is not a copy of the website's — one an
   * editor set in this API's admin — is never replaced, unless `replaceUploads`; even then it
   * is never deleted. True when the row's picture changed.
   */
  private async ensureSiteImage(
    currentId: string | null,
    sources: readonly string[],
    alt: Localized,
    use: (assetId: string) => Promise<unknown>,
    context: Record<string, string>,
    options: { replaceUploads?: boolean } = {},
  ): Promise<boolean> {
    if (!this.storage) return false;
    const current = currentId
      ? await this.prisma.mediaAsset.findUnique({
          where: { id: currentId },
          select: { id: true, storageKey: true },
        })
      : null;
    const copy = current?.storageKey.startsWith(THUMB_PREFIX) ? current : null;
    if (current && !copy && !options.replaceUploads) return false;

    for (const source of sources) {
      const key = `${THUMB_PREFIX}${createHash('sha256').update(source).digest('hex').slice(0, 32)}`;
      if (current?.storageKey === key) return false;
      try {
        let asset = await this.prisma.mediaAsset.findUnique({
          where: { storageKey: key },
          select: { id: true, status: true },
        });
        if (asset?.status !== 'ready') {
          const image = await this.downloadImage(source);
          if (!image) continue;
          await this.storage.putObject(key, image.bytes, image.type);
          const values = {
            status: 'ready' as const,
            declaredMimeType: image.type,
            detectedMimeType: image.type,
            sizeBytes: image.bytes.length,
            confirmedAt: new Date(),
            altTextAr: alt.ar?.slice(0, 300) ?? null,
            altTextHe: alt.he?.slice(0, 300) ?? null,
            altTextEn: alt.en?.slice(0, 300) ?? null,
          };
          asset = await this.prisma.mediaAsset.upsert({
            where: { storageKey: key },
            update: values,
            create: { id: uuidv7(), storageKey: key, ...values },
            select: { id: true, status: true },
          });
        }
        await use(asset.id);
        if (copy) await this.dropThumbnail(copy);
        return true;
      } catch (error) {
        this.logger.warn(
          { err: error, ...context, source },
          'Picture from the club website not copied; the next run retries',
        );
      }
    }
    return false;
  }

  /**
   * A copied picture nothing uses any more: the object, then the row. The same picture can be
   * a highlight's thumbnail, a story's cover and a player's photo — the copy is keyed by its
   * address — and this API's admin accepts any ready picture for a staff member, a product, a
   * post or a supporter's profile too, so every table that can point at one is counted.
   */
  private async dropThumbnail(asset: { id: string; storageKey: string }): Promise<void> {
    const counts = await Promise.all([
      this.prisma.video.count({ where: { thumbnailImageId: asset.id } }),
      this.prisma.article.count({ where: { coverImageId: asset.id } }),
      this.prisma.player.count({ where: { photoAssetId: asset.id } }),
      this.prisma.staffMember.count({ where: { photoAssetId: asset.id } }),
      this.prisma.product.count({ where: { imageAssetId: asset.id } }),
      this.prisma.post.count({ where: { imageAssetId: asset.id } }),
      this.prisma.userProfile.count({ where: { photoAssetId: asset.id } }),
    ]);
    const users = counts.reduce((sum, n) => sum + n, 0);
    if (users > 0 || !this.storage) return;
    if (await this.storage.delete(asset.storageKey)) {
      await this.prisma.mediaAsset.delete({ where: { id: asset.id } });
    }
  }

  /**
   * The bytes of an allowlisted https image, capped in size whatever the server claims, and
   * kept only if they are a JPEG, PNG or WebP by their own signature. Redirects are refused,
   * since one could lead off the allowlisted host.
   */
  private async downloadImage(url: string): Promise<{ bytes: Buffer; type: string } | null> {
    if (!isSiteImage(url)) return null;
    const res = await fetch(url, {
      headers: { accept: 'image/webp,image/jpeg,image/png' },
      redirect: 'error',
      signal: AbortSignal.timeout(ClubSiteImportService.THUMB_TIMEOUT_MS),
    });
    if (!res.ok) {
      await res.body?.cancel();
      throw new Error(`image host answered ${res.status}`);
    }
    const declared = Number(res.headers.get('content-length'));
    if (Number.isFinite(declared) && declared > THUMB_MAX_BYTES) {
      await res.body?.cancel();
      throw new Error('image too large');
    }
    const body = res.body as AsyncIterable<Uint8Array> | null;
    if (!body) throw new Error('image host sent no body');
    const chunks: Uint8Array[] = [];
    let total = 0;
    for await (const chunk of body) {
      total += chunk.byteLength;
      if (total > THUMB_MAX_BYTES) throw new Error('image too large');
      chunks.push(chunk);
    }
    const bytes = Buffer.concat(chunks);
    const type = sniffCrestType(bytes);
    return type && THUMB_TYPES.has(type) ? { bytes, type } : null;
  }
}

// ---------------------------------------------------------------------------

function differs(before: MatchRow, after: Partial<Record<keyof MatchRow, unknown>>): boolean {
  return (Object.keys(after) as (keyof MatchRow)[]).some((field) => {
    const was = before[field];
    const now = after[field];
    return was instanceof Date && now instanceof Date
      ? was.getTime() !== now.getTime()
      : was !== now;
  });
}

function sameStanding(before: StandingRow, after: ReturnType<typeof siteStanding>): boolean {
  return (
    before.position === after.position &&
    before.played === after.played &&
    before.won === after.won &&
    before.drawn === after.drawn &&
    before.lost === after.lost &&
    before.goalsFor === after.goalsFor &&
    before.goalsAgainst === after.goalsAgainst &&
    before.points === after.points &&
    before.pointsDeducted === after.pointsDeducted &&
    before.recentForm.join(',') === after.recentForm.join(',')
  );
}

/** Everything the app shows from a lineup's rows, so only a change to any of it rewrites them. */
function lineupSignature(
  rows: readonly Pick<
    MatchLineupEntry,
    | 'teamId'
    | 'playerId'
    | 'playerName'
    | 'squadNumber'
    | 'isStarting'
    | 'isCaptain'
    | 'position'
    | 'grid'
    | 'externalRef'
  >[],
): string {
  return rows
    .map((r) =>
      [
        r.teamId,
        r.playerId,
        r.playerName,
        r.squadNumber,
        r.isStarting,
        r.isCaptain,
        r.position,
        r.grid,
        r.externalRef,
      ].join('|'),
    )
    .sort()
    .join('\n');
}

function groupBy<T>(rows: readonly T[], key: (row: T) => number): Map<number, T[]> {
  const out = new Map<number, T[]>();
  for (const row of rows) {
    const list = out.get(key(row)) ?? [];
    list.push(row);
    out.set(key(row), list);
  }
  return out;
}

interface TeamRow {
  id: string;
  slug: string;
  externalRef: string | null;
  isClub: boolean;
  crestUrl: string | null;
  names: string[];
  locales: Set<string>;
}

/**
 * Lookups shared across one import, so a season's matches against thirteen clubs do not
 * resolve the same club twenty-six times.
 */
class SiteRun {
  private readonly competitions = new Map<number, string>();
  private readonly seasons = new Map<string, string>();
  private readonly teams = new Map<number, string>();
  private teamRows: TeamRow[] | undefined;
  private squad: { id: string; number: number | null; names: string[] }[] | undefined;
  /** Logos to host once the rows are written: our team id → the website's logo. */
  readonly crestsToHost = new Map<string, string>();

  constructor(
    private readonly prisma: PrismaService,
    readonly clubExt: number,
  ) {}

  async competition(ext: number, name: unknown): Promise<string> {
    const cached = this.competitions.get(ext);
    if (cached) return cached;

    const ref = siteRef('league', ext);
    const known = SITE_COMPETITIONS[ext];
    const text = siteText(name);
    const slug = known?.slug ?? (slugify(text.en ?? '') || `competition-${Math.abs(ext)}`);

    const linked = await this.prisma.competition.findUnique({
      where: { externalRef: ref },
      select: { id: true },
    });
    let id = linked?.id;
    if (!id) {
      // The competition the app already knows by this slug — the seed's, or one the
      // API-Football feed linked, whose reference is left as it is.
      const bySlug = await this.prisma.competition.findUnique({
        where: { slug },
        select: { id: true, externalRef: true },
      });
      if (bySlug) {
        if (!bySlug.externalRef || bySlug.externalRef.startsWith('seed:')) {
          await this.prisma.competition.update({
            where: { id: bySlug.id },
            data: { externalRef: ref },
          });
        }
        id = bySlug.id;
      } else {
        id = uuidv7();
        const names: { locale: string; name: string }[] = known
          ? [
              { locale: 'ar', name: known.names.ar },
              { locale: 'he', name: known.names.he },
              { locale: 'en', name: known.names.en },
            ]
          : (['ar', 'he', 'en'] as const).flatMap((locale) => {
              const value = text[locale];
              return value ? [{ locale, name: value.slice(0, 120) }] : [];
            });
        await this.prisma.competition.create({
          data: {
            id,
            slug,
            externalRef: ref,
            translations: {
              create:
                names.length > 0 ? names : [{ locale: 'en', name: `Competition ${ext}` }],
            },
          },
        });
      }
    }
    this.competitions.set(ext, id);
    return id;
  }

  async season(competitionId: string, label: string): Promise<string> {
    const key = `${competitionId}:${label}`;
    const cached = this.seasons.get(key);
    if (cached) return cached;
    const row = await this.prisma.season.upsert({
      where: { competitionId_label: { competitionId, label } },
      update: {},
      create: { id: uuidv7(), competitionId, label, isCurrent: false },
      select: { id: true },
    });
    this.seasons.set(key, row.id);
    return row.id;
  }

  /**
   * Our team for a website team: by the website's id once linked, then the slug this API
   * uses for it, then the club itself, then by name, and only then a new row.
   *
   * Existing names and crests are never overwritten; the club's crest especially is the image
   * the club supplied. A language the team has no name in yet is added from the website's
   * full names, so the app can show every club by its full name in the reader's language.
   */
  async team(t: SiteTeam): Promise<string> {
    const cached = this.teams.get(t.ext);
    if (cached) return cached;

    const ref = siteRef('team', t.ext);
    const rows = await this.allTeams();
    const free = (r: TeamRow) =>
      r.externalRef === null || !r.externalRef.startsWith(siteRef('team', ''));
    const slug = SITE_TEAM_SLUGS[t.ext];
    const { names, shortNames } = siteTeamNames(t.name, t.fullName);

    let row =
      rows.find((r) => r.externalRef === ref) ??
      (slug ? rows.find((r) => r.slug === slug && free(r)) : undefined) ??
      (t.ext === this.clubExt ? rows.find((r) => r.isClub && free(r)) : undefined) ??
      this.byName(rows.filter(free), [...Object.values(names), ...Object.values(shortNames)]);

    if (!row) {
      const id = uuidv7();
      const base = slug ?? (slugify(names.en ?? '') || `team-${t.ext}`);
      const taken = rows.some((r) => r.slug === base);
      const locales = (['ar', 'he', 'en'] as const).filter((l) => names[l]);
      await this.prisma.team.create({
        data: {
          id,
          slug: taken ? `${base.slice(0, 50)}-${t.ext}` : base,
          externalRef: ref,
          translations: {
            create:
              locales.length > 0
                ? locales.map((locale) => ({
                    locale,
                    name: names[locale]!,
                    shortName: shortNames[locale] ?? names[locale]!.slice(0, 30),
                  }))
                : [{ locale: 'en', name: `Team ${t.ext}`, shortName: `Team ${t.ext}` }],
          },
        },
      });
      row = {
        id,
        slug: base,
        externalRef: ref,
        isClub: false,
        crestUrl: null,
        names: [...Object.values(names), ...Object.values(shortNames)],
        locales: new Set(locales),
      };
      rows.push(row);
    } else {
      if (row.externalRef === null || row.externalRef.startsWith('seed:')) {
        await this.prisma.team.update({ where: { id: row.id }, data: { externalRef: ref } });
        row.externalRef = ref;
      }
      const missing = (['ar', 'he', 'en'] as const).filter(
        (l) => names[l] && !row!.locales.has(l),
      );
      if (missing.length > 0) {
        await this.prisma.teamTranslation.createMany({
          data: missing.map((locale) => ({
            teamId: row!.id,
            locale,
            name: names[locale]!,
            shortName: shortNames[locale] ?? names[locale]!.slice(0, 30),
          })),
          skipDuplicates: true,
        });
        for (const l of missing) row.locales.add(l);
      }
    }

    if (t.logo && !row.isClub && wantsHostedCrest(row.crestUrl) && isCrestSource(t.logo)) {
      this.crestsToHost.set(row.id, t.logo);
    }
    this.teams.set(t.ext, row.id);
    return row.id;
  }

  /** Our club's team: the one the website's club id resolved to, or the row marked as the club. */
  async clubTeamId(): Promise<string | null> {
    const resolved = this.teams.get(this.clubExt);
    if (resolved) return resolved;
    return (await this.allTeams()).find((r) => r.isClub)?.id ?? null;
  }

  /**
   * The website's player ids mapped to our squad, for the club's lineup: a player wearing the
   * shirt number one of our active players wears, whose surname agrees. Matched afresh on
   * every import rather than stored, so a squad change in the admin is followed at once.
   */
  async squadLinks(
    clubTeamId: string | null,
    entries: readonly LineupEntry[],
  ): Promise<Map<number, string>> {
    const linked = new Map<number, string>();
    if (!clubTeamId || entries.length === 0) return linked;
    if (!this.squad) {
      const players = await this.prisma.player.findMany({
        where: { teamId: clubTeamId, isActive: true },
        select: {
          id: true,
          squadNumber: true,
          translations: { select: { fullName: true, shortName: true } },
        },
      });
      this.squad = players.map((p) => ({
        id: p.id,
        number: p.squadNumber,
        names: p.translations.flatMap((t) => [t.fullName, t.shortName]),
      }));
    }
    for (const e of entries) {
      if (e.playerExt === null || e.number === null) continue;
      const player = this.squad.find(
        (p) => p.number === e.number && p.names.some((n) => sharesSurname(e.name, n)),
      );
      if (player) linked.set(e.playerExt, player.id);
    }
    return linked;
  }

  private byName(rows: readonly TeamRow[], theirs: readonly string[]): TeamRow | undefined {
    const wanted = new Set(theirs.map(foldTeamName).filter((n) => n.length > 0));
    if (wanted.size === 0) return undefined;
    return rows.find((r) => r.names.some((n) => wanted.has(foldTeamName(n))));
  }

  private async allTeams(): Promise<TeamRow[]> {
    if (!this.teamRows) {
      const rows = await this.prisma.team.findMany({
        select: {
          id: true,
          slug: true,
          externalRef: true,
          isClub: true,
          crestUrl: true,
          translations: { select: { locale: true, name: true, shortName: true } },
        },
      });
      this.teamRows = rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        externalRef: r.externalRef,
        isClub: r.isClub,
        crestUrl: r.crestUrl,
        names: r.translations.flatMap((t) => [t.name, t.shortName]),
        locales: new Set(r.translations.map((t) => t.locale)),
      }));
    }
    return this.teamRows;
  }
}
