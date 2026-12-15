import { Injectable, Logger, Optional } from '@nestjs/common';
import type { MatchLineupEntry, MatchStatus, MatchTeamStats, Prisma } from '@prisma/client';

import { PrismaService } from '@/shared/database/prisma.service';
import { uuidv7 } from '@/shared/database/uuid';
import { isCrestSource, wantsHostedCrest } from '../crests/crest';
import { TeamCrestService } from '../crests/team-crest.service';
import { MatchChangesService } from '../live/match-changes.service';
import { PlayerPhotoService } from '../player-photos/player-photo.service';
import type { ApiFixture, ApiStandingsLeague, ApiTeamRef } from './api-football.types';
import {
  FEED_REF_PREFIX,
  KNOWN_COMPETITIONS,
  PROVIDER_FORM_ORDER,
  TEAM_SLUG_BY_PROVIDER_ID,
  detectFormOrder,
  feedId,
  feedNameAgrees,
  feedRef,
  flattenStandings,
  mapEvents,
  mapFormations,
  mapLineups,
  mapTeamStats,
  matchState,
  normaliseTeamName,
  recentForm,
  roundLabel,
  scoreFromEvents,
  seasonLabel,
  slugify,
  type FeedEvent,
  type FeedLineupEntry,
  type FeedTeamStats,
  type FormOrder,
  type MatchState,
} from './feed.mapping';

export interface FixturesSummary {
  created: number;
  updated: number;
  unchanged: number;
  /** Fixtures that could not be stored, such as a finished match without a score. */
  skipped: number;
}

export interface MatchDetailSummary {
  /** The match is no longer the feed's: staff took it over, or it was deleted. */
  skipped: boolean;
  status: MatchStatus | null;
  eventsAdded: number;
  eventsRetracted: number;
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** A team row as the reconciliation rules see it. */
interface TeamIdentity {
  slug: string;
  externalRef: string | null;
  names: string[];
}

const teamIdentitySelect = {
  slug: true,
  externalRef: true,
  translations: { select: { name: true, shortName: true } },
} as const;

/** The match fields a fixture import compares and writes. */
const fixtureSelect = {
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

type FixtureRow = Prisma.MatchGetPayload<{ select: typeof fixtureSelect }>;

function identity(row: {
  slug: string;
  externalRef: string | null;
  translations: { name: string; shortName: string }[];
}): TeamIdentity {
  return {
    slug: row.slug,
    externalRef: row.externalRef,
    names: row.translations.flatMap((t) => [t.name, t.shortName]),
  };
}

/**
 * Whether one of our team rows is the provider's team: by reference once linked, otherwise
 * by the alias table, the slug, or a name that reduces to the same words.
 */
function isSameClub(row: TeamIdentity, team: ApiTeamRef): boolean {
  if (row.externalRef) return row.externalRef === feedRef(team.id);
  if (TEAM_SLUG_BY_PROVIDER_ID[team.id] === row.slug) return true;
  const wanted = normaliseTeamName(team.name);
  return (
    row.slug === slugify(team.name) ||
    (wanted !== '' && row.names.some((n) => normaliseTeamName(n) === wanted))
  );
}

/**
 * Writes what the live data feed reports into the football tables the app already reads.
 *
 * The app, the admin and every endpoint keep reading the same tables they always have: the
 * feed is one more writer, not a second source the clients have to know about. That is why
 * a supporter's phone never talks to the provider.
 *
 * **Reconciling with rows that already exist.** A database seeded before the feed was
 * switched on already holds the club's fixtures and the league's teams, without the
 * provider's ids. A club match the feed has not seen before takes over an existing one,
 * in this order:
 *
 *   1. One against the same opponent, on the same side, within a week — the closest. The
 *      league moves kick-offs by a day or two after the fixture list is published (the
 *      2026/27 rounds 1 and 3 moved two days). Two meetings with the same opponent inside
 *      a week are rare, and when a cup tie makes one, the closer match is the one taken.
 *   2. Failing that, one on the same side within a day and a half whose opponent is not
 *      recognisably a different club the provider also lists. Names alone are unreliable —
 *      the provider writes "Maccabi Bnei Raina" where the seed has "Maccabi Bnei Reineh" —
 *      and a misspelled opponent is reconciled this way, its row adopted with the match.
 *      A row against a club the provider lists under its own name is someone else's fixture
 *      (a friendly staff entered, a demo fixture) and is left alone.
 */
@Injectable()
export class FeedImportService {
  private readonly logger = new Logger(FeedImportService.name);

  /** How long one import may spend downloading crests before leaving the rest for the next. */
  private static readonly CREST_BUDGET_MS = 20_000;

  constructor(
    private readonly prisma: PrismaService,
    // Optional so that the importer runs without storage; it then simply hosts no crests.
    @Optional() private readonly crests?: TeamCrestService,
    // Likewise: without it, lineups are stored with no photos.
    @Optional() private readonly playerPhotos?: PlayerPhotoService,
    // And without it, apps see a change at their next poll.
    @Optional() private readonly changes?: MatchChangesService,
  ) {}

  // -------------------------------------------------------------------------
  // Fixtures
  // -------------------------------------------------------------------------

  async importFixtures(
    fixtures: readonly ApiFixture[],
    options: { leagueId: number; clubTeamId: number; season: number },
  ): Promise<FixturesSummary> {
    const providerTeams = new Map<number, ApiTeamRef>();
    for (const f of fixtures) {
      providerTeams.set(f.teams.home.id, f.teams.home);
      providerTeams.set(f.teams.away.id, f.teams.away);
    }
    const run = new ImportRun(this.prisma, options.clubTeamId, [...providerTeams.values()]);
    const summary: FixturesSummary = { created: 0, updated: 0, unchanged: 0, skipped: 0 };
    const changed: string[] = [];
    let leagueSeasonId: string | null = null;

    for (const f of fixtures) {
      try {
        const isLeague = f.league.id === options.leagueId;
        const competitionId = await run.competition(f.league, isLeague);
        const seasonId = await run.season(competitionId, f.league.season);
        if (isLeague && f.league.season === options.season) leagueSeasonId = seasonId;

        const { outcome, matchId } = await this.upsertFixture(run, f, seasonId);
        summary[outcome] += 1;
        if (matchId) changed.push(matchId);
      } catch (error) {
        // One malformed fixture must not cost the club the rest of its season.
        summary.skipped += 1;
        this.logger.warn({ err: error, fixtureId: f.fixture.id }, 'Feed fixture not stored');
      }
    }

    // The league's season becomes the current one only once the provider has fixtures for
    // it. Before the new fixture list is out, last season stays current and its table stays
    // on screen, which is what StandingsService expects during the summer.
    if (leagueSeasonId) await this.markCurrent(leagueSeasonId);
    await this.changes?.changed(changed);
    await this.hostCrests(run);

    return summary;
  }

  private async upsertFixture(
    run: ImportRun,
    f: ApiFixture,
    seasonId: string,
  ): Promise<{ outcome: 'created' | 'updated' | 'unchanged' | 'skipped'; matchId?: string }> {
    const ref = feedRef(f.fixture.id);
    const kickoffAt = new Date(f.fixture.timestamp * 1000);
    if (Number.isNaN(kickoffAt.getTime())) return { outcome: 'skipped' };

    let existing: FixtureRow | null = await this.prisma.match.findUnique({
      where: { externalRef: ref },
      select: fixtureSelect,
    });

    const clubIsHome = f.teams.home.id === run.clubTeamId;
    const clubIsAway = f.teams.away.id === run.clubTeamId;
    if (!existing && (clubIsHome || clubIsAway)) {
      existing = await this.adoptableMatch(run, f, kickoffAt, clubIsHome);
    }

    const homeTeamId = await run.team(f.teams.home, existing?.homeTeamId);
    const awayTeamId = await run.team(f.teams.away, existing?.awayTeamId);
    if (homeTeamId === awayTeamId) return { outcome: 'skipped' };

    const state = matchState(f);
    const venueName =
      f.fixture.venue?.name?.trim().slice(0, 120) || existing?.venueName || null;
    const round = roundLabel(f.league.round) ?? existing?.round ?? null;

    const data = {
      externalRef: ref,
      seasonId,
      homeTeamId,
      awayTeamId,
      kickoffAt,
      venueName,
      round,
      // A match staff have taken over keeps its schedule in step with the provider, but its
      // result is theirs.
      ...(state && !existing?.feedPausedAt ? state : {}),
    };

    if (!existing) {
      if (!state) return { outcome: 'skipped' };
      const id = uuidv7();
      await this.prisma.match.create({ data: { id, ...data } });
      return { outcome: 'created', matchId: id };
    }

    const changed = (Object.keys(data) as (keyof typeof data)[]).some((field) => {
      const before = existing[field as keyof typeof existing];
      const after = data[field];
      return before instanceof Date && after instanceof Date
        ? before.getTime() !== after.getTime()
        : before !== after;
    });
    if (!changed) return { outcome: 'unchanged' };

    await this.prisma.match.update({
      where: { id: existing.id },
      data: { ...data, version: { increment: 1 } },
    });
    return { outcome: 'updated', matchId: existing.id };
  }

  /**
   * An existing club match, not yet the feed's, for the feed to take over — or null to
   * create one. See the class comment for the two rules and why.
   */
  private async adoptableMatch(
    run: ImportRun,
    f: ApiFixture,
    kickoffAt: Date,
    clubIsHome: boolean,
  ): Promise<FixtureRow | null> {
    const opponent = clubIsHome ? f.teams.away : f.teams.home;
    const candidates = await this.prisma.match.findMany({
      where: {
        kickoffAt: {
          gte: new Date(kickoffAt.getTime() - 7 * DAY),
          lte: new Date(kickoffAt.getTime() + 7 * DAY),
        },
        // Only rows nobody else owns: seeded ones and ones without a reference.
        OR: [{ externalRef: null }, { externalRef: { startsWith: 'seed:' } }],
        ...(clubIsHome ? { homeTeam: { isClub: true } } : { awayTeam: { isClub: true } }),
      },
      select: {
        ...fixtureSelect,
        homeTeam: { select: teamIdentitySelect },
        awayTeam: { select: teamIdentitySelect },
      },
    });

    const scored = candidates.map((c) => ({
      row: c,
      gap: Math.abs(c.kickoffAt.getTime() - kickoffAt.getTime()),
      opponent: identity(clubIsHome ? c.awayTeam : c.homeTeam),
    }));
    const closest = (list: typeof scored) =>
      list.reduce<(typeof scored)[number] | null>(
        (best, c) => (!best || c.gap < best.gap ? c : best),
        null,
      );

    const sameOpponent = closest(scored.filter((c) => isSameClub(c.opponent, opponent)));
    const choice =
      sameOpponent ??
      closest(
        scored.filter(
          (c) =>
            c.gap <= 36 * HOUR &&
            // Linked to another provider team, or recognisably another club in this season's
            // list: a different fixture, not a misspelling of this one.
            !c.opponent.externalRef &&
            !run.providerTeams.some((t) => t.id !== opponent.id && isSameClub(c.opponent, t)),
        ),
      );
    if (!choice) return null;

    const { homeTeam: _home, awayTeam: _away, ...row } = choice.row;
    return row;
  }

  /**
   * Makes the league season current, and nothing else.
   *
   * There is one current season across every competition, not one per competition: the
   * standings screen and season-ticket checkout both ask for "the" current season, and a
   * cup season marked current would put the cup where the league table belongs.
   */
  private async markCurrent(seasonId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.season.updateMany({
        where: { isCurrent: true, id: { not: seasonId } },
        data: { isCurrent: false },
      }),
      this.prisma.season.update({ where: { id: seasonId }, data: { isCurrent: true } }),
    ]);
  }

  // -------------------------------------------------------------------------
  // Standings
  // -------------------------------------------------------------------------

  async importStandings(
    payload: ApiStandingsLeague,
    options: { clubTeamId: number },
  ): Promise<{ rows: number; formOrder: FormOrder }> {
    const run = new ImportRun(this.prisma, options.clubTeamId);
    const competitionId = await run.competition(
      { id: payload.league.id, name: payload.league.name ?? `League ${payload.league.id}` },
      true,
    );
    const seasonId = await run.season(competitionId, payload.league.season);

    const rows = flattenStandings(payload.league.standings ?? []);
    if (rows.length === 0) return { rows: 0, formOrder: PROVIDER_FORM_ORDER };

    const teamIds = new Map<number, string>();
    for (const row of rows) teamIds.set(row.team.id, await run.team(row.team));

    const clubRow = rows.find((row) => row.team.id === options.clubTeamId);
    const formOrder =
      detectFormOrder(clubRow?.form, await this.clubResults(seasonId)) ?? PROVIDER_FORM_ORDER;
    const ours = [...teamIds.values()];

    await this.prisma.$transaction([
      this.prisma.standingRow.deleteMany({ where: { seasonId, teamId: { notIn: ours } } }),
      ...rows.map((row) => {
        const teamId = teamIds.get(row.team.id)!;
        const values = {
          position: row.position,
          played: row.all.played,
          won: row.all.win,
          drawn: row.all.draw,
          lost: row.all.lose,
          goalsFor: row.all.goals.for,
          goalsAgainst: row.all.goals.against,
          points: row.points,
          // The provider's points already include any deduction (Ironi Tiberias, 2026/27:
          // three wins and five draws, five points). What the results earned minus what the
          // table gives is the deduction, stored so the row can explain its arithmetic.
          pointsDeducted: Math.max(0, row.all.win * 3 + row.all.draw - row.points),
          recentForm: recentForm(row.form, formOrder),
        };
        return this.prisma.standingRow.upsert({
          where: { seasonId_teamId: { seasonId, teamId } },
          update: values,
          create: { id: uuidv7(), seasonId, teamId, ...values },
        });
      }),
    ]);
    await this.hostCrests(run);

    return { rows: rows.length, formOrder };
  }

  /**
   * The club's own copies of the logos an import met, made once its rows are written.
   *
   * A failure leaves the team without a crest, never with the provider's URL, and the next
   * import (which meets the team again) retries. Bounded in time, so that a slow image host
   * cannot hold the feed's pass.
   */
  private async hostCrests(run: ImportRun): Promise<void> {
    if (!this.crests || run.crestsToHost.size === 0) return;
    const deadline = Date.now() + FeedImportService.CREST_BUDGET_MS;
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

  /** The club's last five league results in a season, newest first, as W, D or L. */
  private async clubResults(seasonId: string): Promise<string[]> {
    const matches = await this.prisma.match.findMany({
      where: {
        seasonId,
        status: 'finished',
        OR: [{ homeTeam: { isClub: true } }, { awayTeam: { isClub: true } }],
      },
      orderBy: { kickoffAt: 'desc' },
      take: 5,
      select: { homeScore: true, awayScore: true, homeTeam: { select: { isClub: true } } },
    });
    return matches.map((m) => {
      const ours = m.homeTeam.isClub ? m.homeScore! : m.awayScore!;
      const theirs = m.homeTeam.isClub ? m.awayScore! : m.homeScore!;
      return ours > theirs ? 'W' : ours < theirs ? 'L' : 'D';
    });
  }

  // -------------------------------------------------------------------------
  // One match, live
  // -------------------------------------------------------------------------

  /**
   * Status, minute, score, timeline, lineups and statistics for one match.
   *
   * Writes only what changed, so a poll every 90 seconds through a quiet spell of a match
   * does not bump the match's version or rewrite its lineup forty times.
   */
  async importMatchDetail(
    matchId: string,
    f: ApiFixture,
    options: { clubTeamId: number },
  ): Promise<MatchDetailSummary> {
    const match = await this.prisma.match.findUnique({
      where: { id: matchId },
      select: {
        id: true,
        status: true,
        minute: true,
        homeScore: true,
        awayScore: true,
        homeTeamId: true,
        awayTeamId: true,
        feedPausedAt: true,
        homeTeam: { select: { isClub: true } },
        awayTeam: { select: { isClub: true } },
        homeFormation: true,
        awayFormation: true,
        lineup: true,
        teamStats: true,
      },
    });
    const none: MatchDetailSummary = {
      skipped: true,
      status: null,
      eventsAdded: 0,
      eventsRetracted: 0,
    };
    if (!match || match.feedPausedAt) return none;

    const ourTeam = (providerTeamId: number | null): string | null =>
      providerTeamId === f.teams.home.id
        ? match.homeTeamId
        : providerTeamId === f.teams.away.id
          ? match.awayTeamId
          : null;

    const state = matchState(f);
    const events = mapEvents(f);
    const lineup = mapLineups(f);
    const formations = mapFormations(f);

    const clubOurTeamId = match.homeTeam.isClub
      ? match.homeTeamId
      : match.awayTeam.isClub
        ? match.awayTeamId
        : null;
    // The provider names a player differently in different places: "A. Ebraheim" in the
    // lineup is "Ahmed Ibrahim Salman" in the timeline. Every name helps the name check.
    const eventNames = new Map<number, string[]>();
    for (const p of events.flatMap((e) => [e.player, e.related])) {
      if (p?.id == null || !p.name) continue;
      eventNames.set(p.id, [...(eventNames.get(p.id) ?? []), p.name]);
    }
    const squad = await this.squadLinks(
      clubOurTeamId,
      lineup.filter((e) => e.providerTeamId === options.clubTeamId),
      [
        ...events.flatMap((e) => [e.player?.id, e.related?.id]),
        ...lineup.map((e) => e.providerPlayerId),
      ],
      eventNames,
    );

    if (state && events.length > 0) {
      const counted = scoreFromEvents(events, f.teams.home.id, f.teams.away.id);
      if (counted.home !== state.homeScore || counted.away !== state.awayScore) {
        this.logger.warn(
          {
            matchId,
            score: [state.homeScore, state.awayScore],
            events: [counted.home, counted.away],
          },
          "Feed score and the feed's own goal events disagree; showing the provider's score",
        );
      }
    }

    const summary = await this.prisma.$transaction(
      async (tx) => {
        // Lock the row and re-check, inside the transaction: an operator taking the match
        // over takes the same row lock, so the feed either finishes this write before the
        // takeover or sees it and stops. Without the lock a poll that started a moment
        // before the takeover could still overwrite the operator's first entry.
        const locked = await tx.$queryRaw<{ feed_paused_at: Date | null }[]>`
          SELECT feed_paused_at FROM matches WHERE id = ${matchId}::uuid FOR UPDATE`;
        if (locked.length === 0 || locked[0]!.feed_paused_at) return none;

        if (state && stateChanged(match, state)) {
          await tx.match.update({
            where: { id: matchId },
            data: { ...state, version: { increment: 1 } },
          });
        }

        const { added, retracted } = await this.syncEvents(
          tx,
          matchId,
          events,
          ourTeam,
          squad,
        );
        await this.syncLineup(tx, match, lineup, ourTeam, squad);
        await this.syncFormations(tx, match, f, formations);
        await this.syncStats(tx, match, f, ourTeam);

        return {
          skipped: false,
          status: state?.status ?? match.status,
          eventsAdded: added,
          eventsRetracted: retracted,
        };
      },
      { timeout: 15_000 },
    );

    // Announced on every import that was not skipped: what the writes above changed is not
    // tracked one by one, and an unchanged page costs the apps a 304.
    if (!summary.skipped) await this.changes?.changed([matchId]);

    // The players' photos, once the lineup is stored and outside its transaction: a slow
    // image host costs a missing photo for a few minutes, never a late score.
    if (!summary.skipped && lineup.length > 0) {
      this.playerPhotos?.hostSoon(lineup.map((e) => e.providerPlayerId));
    }
    return summary;
  }

  /**
   * The provider's player ids mapped to our squad, linking players seen for the first time.
   *
   * A player is linked when the club's lineup has them under a shirt number our active
   * players wear, and the name of exactly one of those players agrees with a name the feed
   * gives them (feedNameAgrees). Once linked, their goals and cards show under the name the
   * club gave them, in the supporter's language. The link is permanent and nothing undoes
   * it, so the number alone never makes one: when two players in the shirt both agree, or
   * neither does, nobody is linked.
   *
   * The provider sometimes knows one of our players by two ids, one in a lineup and another
   * in the same match's timeline: #29 Ahmad Salman is 325266 in the 28 November lineup and
   * 521722 in its goal. A lineup row with an unknown id, the shirt of a player already linked
   * by another id that is not in this lineup, and their name, is that player — for this
   * match only. The id they were first linked by stays theirs.
   */
  private async squadLinks(
    clubTeamId: string | null,
    clubLineup: readonly FeedLineupEntry[],
    providerIds: readonly (number | null | undefined)[],
    otherNames: ReadonlyMap<number, readonly string[]> = new Map(),
  ): Promise<Map<number, string>> {
    const ids = [...new Set(providerIds.filter((id): id is number => typeof id === 'number'))];
    const linked = new Map<number, string>();
    if (ids.length === 0) return linked;

    const known = await this.prisma.player.findMany({
      where: { externalRef: { in: ids.map(feedRef) } },
      select: { id: true, externalRef: true },
    });
    for (const p of known)
      linked.set(Number(p.externalRef!.slice(FEED_REF_PREFIX.length)), p.id);

    if (!clubTeamId) return linked;
    const inLineup = new Set(clubLineup.map((entry) => entry.providerPlayerId));
    for (const entry of clubLineup) {
      if (entry.providerPlayerId === null || entry.number === null || !entry.name) continue;
      if (linked.has(entry.providerPlayerId)) continue;

      // Every player in that shirt, not the first: the website's squad can list two players
      // under one number (club-site-feed), and only the name tells them apart. Full names
      // only: a short name is the family name alone, which two players can share ("Ganame"),
      // without the initial that tells them apart.
      const wearers = await this.prisma.player.findMany({
        where: { teamId: clubTeamId, squadNumber: entry.number, isActive: true },
        select: {
          id: true,
          externalRef: true,
          translations: { select: { fullName: true } },
        },
      });
      const theirs = [entry.name, ...(otherNames.get(entry.providerPlayerId) ?? [])];
      const agree = wearers.filter((wearer) =>
        theirs.some((name) =>
          wearer.translations.some((t) => feedNameAgrees(name, t.fullName)),
        ),
      );
      if (agree.length > 1) {
        this.logger.warn(
          { feedPlayer: entry.name, number: entry.number, players: agree.map((w) => w.id) },
          'Several squad players in one shirt agree with the feed name; linked none of them',
        );
      }
      if (agree.length !== 1) continue;
      const candidate = agree[0]!;

      if (candidate.externalRef !== null) {
        // Their own id in this lineup would make this row somebody else.
        if (inLineup.has(feedId(candidate.externalRef))) continue;
        linked.set(entry.providerPlayerId, candidate.id);
        this.logger.log(
          { playerId: candidate.id, feedPlayer: entry.name, number: entry.number },
          'A squad player the live data feed knows by a second id, matched by shirt and name',
        );
        continue;
      }

      await this.prisma.player.update({
        where: { id: candidate.id },
        data: { externalRef: feedRef(entry.providerPlayerId) },
      });
      linked.set(entry.providerPlayerId, candidate.id);
      this.logger.log(
        { playerId: candidate.id, feedPlayer: entry.name, number: entry.number },
        'Linked a squad player to the live data feed',
      );
    }
    return linked;
  }

  private async syncEvents(
    tx: Prisma.TransactionClient,
    matchId: string,
    events: ReturnType<typeof mapEvents>,
    ourTeam: (providerTeamId: number | null) => string | null,
    squad: Map<number, string>,
  ): Promise<{ added: number; retracted: number }> {
    const existing = await tx.matchEvent.findMany({
      where: { matchId, externalRef: { not: null }, deletedAt: null },
      select: {
        id: true,
        externalRef: true,
        playerExternalRef: true,
        relatedPlayerExternalRef: true,
      },
    });
    const have = new Set(existing.map((e) => e.externalRef!));
    // The provider's ids for the event's players, the same way round as the names: how the
    // lineup finds a player's goals, cards and substitution (lineup-facts.ts).
    const refsOf = (e: FeedEvent) => ({
      playerExternalRef: e.player?.id != null ? feedRef(e.player.id) : null,
      relatedPlayerExternalRef: e.related?.id != null ? feedRef(e.related.id) : null,
    });
    const incoming = new Set(events.map((e) => e.key));

    const additions = events.filter((e) => !have.has(e.key));
    // An empty list where there were events is a provider hiccup, not every goal of the match
    // being ruled out at once. Retracting on it would empty a live timeline in front of
    // everyone watching.
    const withdrawals =
      events.length === 0 ? [] : existing.filter((e) => !incoming.has(e.externalRef!));

    if (additions.length > 0) {
      await tx.matchEvent.createMany({
        data: additions.map((e) => {
          const playerId = e.player?.id != null ? (squad.get(e.player.id) ?? null) : null;
          const relatedId = e.related?.id != null ? (squad.get(e.related.id) ?? null) : null;
          return {
            id: uuidv7(),
            matchId,
            type: e.type,
            minute: e.minute,
            stoppageMinute: e.stoppageMinute,
            teamId: ourTeam(e.providerTeamId),
            playerId,
            relatedPlayerId: relatedId,
            playerName: playerId ? null : (e.player?.name?.slice(0, 120) ?? null),
            relatedPlayerName: relatedId ? null : (e.related?.name?.slice(0, 120) ?? null),
            note: e.note,
            externalRef: e.key,
            ...refsOf(e),
          };
        }),
      });
    }
    // An event stored before the feed kept its players' ids is the same event, so the same
    // row: it gets the ids the next time the match is read, rather than a duplicate.
    const stored = new Map(existing.map((row) => [row.externalRef!, row]));
    for (const e of events) {
      const row = stored.get(e.key);
      if (!row) continue;
      const refs = refsOf(e);
      if (
        row.playerExternalRef === refs.playerExternalRef &&
        row.relatedPlayerExternalRef === refs.relatedPlayerExternalRef
      ) {
        continue;
      }
      await tx.matchEvent.update({ where: { id: row.id }, data: refs });
    }
    if (withdrawals.length > 0) {
      await tx.matchEvent.updateMany({
        where: { id: { in: withdrawals.map((e) => e.id) } },
        data: { deletedAt: new Date(), deletedReason: 'Withdrawn by the live data feed' },
      });
    }
    return { added: additions.length, retracted: withdrawals.length };
  }

  private async syncLineup(
    tx: Prisma.TransactionClient,
    match: { id: string; lineup: MatchLineupEntry[] },
    lineup: readonly FeedLineupEntry[],
    ourTeam: (providerTeamId: number | null) => string | null,
    squad: Map<number, string>,
  ): Promise<void> {
    // Nothing yet — lineups come about an hour before kick-off — is not "nobody is playing".
    if (lineup.length === 0) return;

    const rows = lineup
      .map((e) => {
        const teamId = ourTeam(e.providerTeamId);
        if (!teamId) return null;
        const playerId =
          e.providerPlayerId !== null ? (squad.get(e.providerPlayerId) ?? null) : null;
        return {
          teamId,
          playerId,
          // A linked squad player's name comes from the squad, in the reader's language.
          playerName: playerId ? null : e.name,
          squadNumber: e.number,
          isStarting: e.isStarting,
          isCaptain: e.isCaptain,
          position: e.position,
          grid: e.grid,
          // Kept for every player, squad or not: it is how their photo is found.
          externalRef: e.providerPlayerId !== null ? feedRef(e.providerPlayerId) : null,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    // Everything the app shows from a row, so a change to any of it — a starter moved on the
    // pitch included — rewrites the lineup, and nothing else does.
    const signature = (r: {
      teamId: string;
      playerId: string | null;
      playerName: string | null;
      squadNumber: number | null;
      isStarting: boolean;
      isCaptain: boolean;
      position: string | null;
      grid: string | null;
      externalRef: string | null;
    }) =>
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
      ].join('|');
    const before = match.lineup.map(signature).sort().join('\n');
    const after = rows.map(signature).sort().join('\n');
    if (before === after) return;

    await tx.matchLineupEntry.deleteMany({ where: { matchId: match.id } });
    await tx.matchLineupEntry.createMany({
      data: rows.map((r) => ({ id: uuidv7(), matchId: match.id, ...r })),
    });
  }

  /**
   * Each side's formation, from the lineups. Like the lineup itself, no lineups yet is not a
   * reason to forget a formation already stored; a team whose lineup came without one has
   * none. Not a change to the match's score or status, so its version is left alone.
   */
  private async syncFormations(
    tx: Prisma.TransactionClient,
    match: { id: string; homeFormation: string | null; awayFormation: string | null },
    f: ApiFixture,
    formations: ReadonlyMap<number, string>,
  ): Promise<void> {
    const lineups = f.lineups ?? [];
    if (lineups.length === 0) return;
    const has = (teamId: number) => lineups.some((l) => l.team.id === teamId);

    const data: { homeFormation?: string | null; awayFormation?: string | null } = {};
    if (has(f.teams.home.id)) {
      const home = formations.get(f.teams.home.id) ?? null;
      if (home !== match.homeFormation) data.homeFormation = home;
    }
    if (has(f.teams.away.id)) {
      const away = formations.get(f.teams.away.id) ?? null;
      if (away !== match.awayFormation) data.awayFormation = away;
    }
    if (Object.keys(data).length > 0) {
      await tx.match.update({ where: { id: match.id }, data });
    }
  }

  private async syncStats(
    tx: Prisma.TransactionClient,
    match: { id: string; teamStats: MatchTeamStats[] },
    f: ApiFixture,
    ourTeam: (providerTeamId: number | null) => string | null,
  ): Promise<void> {
    for (const team of f.statistics ?? []) {
      const teamId = ourTeam(team.team.id);
      const stats = mapTeamStats(team.statistics ?? []);
      if (!teamId || !stats) continue;

      const current = match.teamStats.find((s) => s.teamId === teamId);
      if (
        current &&
        (Object.keys(stats) as (keyof FeedTeamStats)[]).every((k) => current[k] === stats[k])
      ) {
        continue;
      }
      await tx.matchTeamStats.upsert({
        where: { matchId_teamId: { matchId: match.id, teamId } },
        update: stats,
        create: { matchId: match.id, teamId, ...stats },
      });
    }
  }
}

function stateChanged(
  before: {
    status: MatchStatus;
    minute: number | null;
    homeScore: number | null;
    awayScore: number | null;
  },
  after: MatchState,
): boolean {
  return (
    before.status !== after.status ||
    before.minute !== after.minute ||
    before.homeScore !== after.homeScore ||
    before.awayScore !== after.awayScore
  );
}

/**
 * Lookups shared across one import, so a season's thirty fixtures against fourteen clubs do
 * not resolve the same club thirty times.
 */
class ImportRun {
  private readonly competitions = new Map<number, string>();
  private readonly seasons = new Map<string, string>();
  private readonly teams = new Map<number, string>();
  private unclaimedTeams: { id: string; slug: string; names: string[] }[] | undefined;
  /**
   * Logos to host once this import's rows are written: our team id → the provider's logo.
   * The downloads wait until then so that a slow image host costs a missing crest, never
   * the import.
   */
  readonly crestsToHost = new Map<string, string>();

  constructor(
    private readonly prisma: PrismaService,
    readonly clubTeamId: number,
    /** Every team in the import's fixtures, to tell a misspelling from a different club. */
    readonly providerTeams: readonly ApiTeamRef[] = [],
  ) {}

  async competition(
    league: { id: number; name: string },
    isClubLeague: boolean,
  ): Promise<string> {
    const cached = this.competitions.get(league.id);
    if (cached) return cached;

    const ref = feedRef(league.id);
    let row = await this.prisma.competition.findUnique({
      where: { externalRef: ref },
      select: { id: true },
    });

    const known =
      KNOWN_COMPETITIONS[league.id] ?? (isClubLeague ? KNOWN_COMPETITIONS[383] : undefined);

    if (!row) {
      // The league the app's table shows is the one whose season is current — the seed's
      // "israeli-premier-league", which the provider calls "Ligat Ha'al". A cup the app
      // already knows is found by the slug the app gave it, whatever the provider calls it.
      const adopt =
        (isClubLeague
          ? await this.prisma.competition.findFirst({
              where: { externalRef: null, seasons: { some: { isCurrent: true } } },
              select: { id: true },
            })
          : null) ??
        (known
          ? await this.prisma.competition.findFirst({
              where: { externalRef: null, slug: known.slug },
              select: { id: true },
            })
          : null) ??
        (await this.prisma.competition.findFirst({
          where: { externalRef: null, slug: slugify(league.name) },
          select: { id: true },
        }));

      if (adopt) {
        await this.prisma.competition.update({
          where: { id: adopt.id },
          data: { externalRef: ref },
        });
        row = adopt;
      } else {
        const id = uuidv7();
        await this.prisma.competition.create({
          data: {
            id,
            externalRef: ref,
            slug: await this.freeSlug(
              'competition',
              known?.slug ?? (slugify(league.name) || `competition-${league.id}`),
              league.id,
            ),
            // The club's competitions are named in all three languages, as the seed names
            // them. Any other arrives in English only, the one language the provider has.
            translations: {
              create: known
                ? [
                    { locale: 'ar', name: known.names.ar },
                    { locale: 'he', name: known.names.he },
                    { locale: 'en', name: known.names.en },
                  ]
                : [{ locale: 'en', name: league.name.slice(0, 120) }],
            },
          },
        });
        row = { id };
      }
    }

    this.competitions.set(league.id, row.id);
    return row.id;
  }

  async season(competitionId: string, year: number): Promise<string> {
    const label = seasonLabel(year);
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
   * Our team for a provider team: by reference, then the club itself, then the row a matched
   * fixture already pointed at, then by name, and only then a new row.
   *
   * Existing names and crests are never overwritten. The club's crest especially: it is the
   * real image the club supplied, and the provider's logo is someone else's copy of it. The
   * one exception is a crest that is only the provider's URL, which an earlier version stored:
   * like a missing crest, it is replaced by the club's own copy of the logo (hostCrests).
   */
  async team(team: ApiTeamRef, adoptable?: string): Promise<string> {
    const cached = this.teams.get(team.id);
    if (cached) return cached;

    const ref = feedRef(team.id);
    // The provider's logo is only ever downloaded by the backend, and its URL never stored:
    // see crests/crest.ts.
    const logo = isCrestSource(team.logo) ? team.logo : null;

    const known = await this.prisma.team.findUnique({
      where: { externalRef: ref },
      select: { id: true, crestUrl: true, isClub: true },
    });
    if (known) {
      if (logo && !known.isClub && wantsHostedCrest(known.crestUrl)) {
        this.crestsToHost.set(known.id, logo);
      }
      this.teams.set(team.id, known.id);
      return known.id;
    }

    let adopt: { id: string; isClub: boolean; crestUrl: string | null } | null = null;
    if (team.id === this.clubTeamId) {
      adopt = await this.prisma.team.findFirst({
        where: { isClub: true, externalRef: null },
        select: { id: true, isClub: true, crestUrl: true },
      });
    } else {
      // A name that matches wins over the matched fixture's opponent. The fixture match is
      // by date, and a seeded fixture with the right date but the wrong opponent would
      // otherwise hand that opponent's row — and its name — to a different club. An alias
      // (a club the provider knows by a former name) wins over both.
      const unclaimed = await this.unclaimed();
      const alias = TEAM_SLUG_BY_PROVIDER_ID[team.id];
      const byName =
        (alias ? unclaimed.find((t) => t.slug === alias) : undefined) ??
        unclaimed.find((t) => isSameClub({ ...t, externalRef: null }, team));
      if (byName) {
        adopt = { id: byName.id, isClub: false, crestUrl: null };
      } else if (adoptable) {
        adopt = await this.prisma.team.findFirst({
          where: { id: adoptable, isClub: false, externalRef: null },
          select: { id: true, isClub: true, crestUrl: true },
        });
      }
    }

    if (adopt) {
      const current = await this.prisma.team.findUniqueOrThrow({
        where: { id: adopt.id },
        select: { crestUrl: true },
      });
      await this.prisma.team.update({ where: { id: adopt.id }, data: { externalRef: ref } });
      if (logo && !adopt.isClub && wantsHostedCrest(current.crestUrl)) {
        this.crestsToHost.set(adopt.id, logo);
      }
      this.unclaimedTeams = this.unclaimedTeams?.filter((t) => t.id !== adopt.id);
      this.teams.set(team.id, adopt.id);
      return adopt.id;
    }

    const id = uuidv7();
    const name = team.name.trim().slice(0, 120) || `Team ${team.id}`;
    await this.prisma.team.create({
      data: {
        id,
        externalRef: ref,
        slug: await this.freeSlug('team', slugify(name) || `team-${team.id}`, team.id),
        // English only: the provider has no Arabic or Hebrew names. The app's fallback
        // chain shows English to every reader until staff add a translation.
        translations: { create: { locale: 'en', name, shortName: name.slice(0, 30) } },
      },
    });
    if (logo) this.crestsToHost.set(id, logo);
    this.teams.set(team.id, id);
    return id;
  }

  private async unclaimed(): Promise<{ id: string; slug: string; names: string[] }[]> {
    if (!this.unclaimedTeams) {
      const rows = await this.prisma.team.findMany({
        where: { externalRef: null, isClub: false },
        select: {
          id: true,
          slug: true,
          translations: { select: { name: true, shortName: true } },
        },
      });
      this.unclaimedTeams = rows.map((t) => ({
        id: t.id,
        slug: t.slug,
        names: t.translations.flatMap((tr) => [tr.name, tr.shortName]),
      }));
    }
    return this.unclaimedTeams;
  }

  private async freeSlug(
    kind: 'team' | 'competition',
    base: string,
    providerId: number,
  ): Promise<string> {
    const taken =
      kind === 'team'
        ? await this.prisma.team.findUnique({ where: { slug: base }, select: { id: true } })
        : await this.prisma.competition.findUnique({
            where: { slug: base },
            select: { id: true },
          });
    return taken ? `${base.slice(0, 50)}-${providerId}` : base;
  }
}
