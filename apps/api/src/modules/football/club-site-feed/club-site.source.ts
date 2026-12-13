import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import {
  siteLogoUrl,
  siteMediaUrl,
  type FinishedResult,
  type SiteHighlightRow,
  type SiteLineupRow,
  type SiteStandingRow,
  type SiteTeamStatsRow,
} from './club-site.mapping';

/** A team as the website's rows describe it. */
export interface SiteTeam {
  ext: number;
  name: unknown;
  fullName: unknown;
  /** A logo the crest service may download, or null. */
  logo: string | null;
}

export interface SiteMatch {
  ext: number;
  kickoffAt: Date;
  /** Whether the league has timed the match; until then `kickoffAt` is a placeholder. */
  timeSet: boolean;
  status: string | null;
  minute: number | null;
  homeScore: number | null;
  awayScore: number | null;
  stage: string | null;
  roundNumber: number | null;
  roundName: string | null;
  stadium: unknown;
  leagueExt: number;
  leagueName: unknown;
  home: SiteTeam;
  away: SiteTeam;
}

export interface SiteStanding extends SiteStandingRow {
  team: SiteTeam;
}

export interface SiteLineupRows extends SiteLineupRow {
  matchExt: number;
}

export interface SiteTeamStats extends SiteTeamStatsRow {
  matchExt: number;
}

type Db = Prisma.TransactionClient;

/**
 * The queries the app makes of the club website's database.
 *
 * Each one reads what the website's own pages read (MatchQueries.ts, LeagueTableServer.tsx,
 * MatchDetailsServer.tsx, HighlightsIndexServer.tsx), so the two show the same matches, the
 * same table and the same highlights. Table and column names are the website's: quoted
 * PascalCase, as its Prisma schema creates them.
 *
 * The website stores `dateUtc` as a timestamp without a time zone, holding UTC. Prisma reads
 * such a value as UTC, and the season bounds are passed as UTC timestamps without a zone, so
 * nothing here depends on the database server's own time zone (Israel's).
 */
@Injectable()
export class ClubSiteSource {
  /**
   * The club's matches this season: the league's, by the season they are filed under, and the
   * cup ties the website's staff enter by hand (in competitions with negative ids), by date —
   * whatever season the admin filed a tie under, it is shown when it is played.
   */
  async clubMatches(
    db: Db,
    params: { clubExt: number; leagueExt: number; seasonCode: string; from: Date; to: Date },
  ): Promise<SiteMatch[]> {
    const rows = await db.$queryRawUnsafe<Record<string, unknown>[]>(
      `
      SELECT m."externalNumericId" AS ext, m."dateUtc" AS "kickoffAt", m."localHour" AS "localHour",
             m.status::text AS status,
             m."currentMinute" AS minute, m."homeScore" AS "homeScore", m."awayScore" AS "awayScore",
             m.stage::text AS stage, r."roundNumber" AS "roundNumber", r.name AS "roundName",
             st.name AS stadium, l."externalNumericId" AS "leagueExt", l.name AS "leagueName",
             ht."externalNumericId" AS "homeExt", ht.name AS "homeName", ht."fullName" AS "homeFullName",
             ht."logoUrl" AS "homeLogoUrl", hm.url AS "homeLogoPath", hm.filename AS "homeLogoFile",
             hs.endpoint AS "homeLogoHost",
             aw."externalNumericId" AS "awayExt", aw.name AS "awayName", aw."fullName" AS "awayFullName",
             aw."logoUrl" AS "awayLogoUrl", am.url AS "awayLogoPath", am.filename AS "awayLogoFile",
             asv.endpoint AS "awayLogoHost"
      FROM "Match" m
      JOIN "League" l ON l.id = m."leagueId"
      JOIN "Team" ht ON ht.id = m."homeTeamId"
      JOIN "Team" aw ON aw.id = m."awayTeamId"
      LEFT JOIN "Season" se ON se.id = m."seasonId"
      LEFT JOIN "MatchRound" r ON r.id = m."roundId"
      LEFT JOIN "Stadium" st ON st.id = m."stadiumId"
      LEFT JOIN "Media" hm ON hm.id = ht."logoMediaId"
      LEFT JOIN "Server" hs ON hs.id = hm."serverId"
      LEFT JOIN "Media" am ON am.id = aw."logoMediaId"
      LEFT JOIN "Server" asv ON asv.id = am."serverId"
      WHERE $1::int IN (ht."externalNumericId", aw."externalNumericId")
        AND m."dateUtc" IS NOT NULL
        AND m."externalNumericId" IS NOT NULL
        AND (
          (l."externalNumericId" = $2::int AND se.code = $3::text)
          OR (l."externalNumericId" < 0 AND m."dateUtc" >= $4::timestamp AND m."dateUtc" < $5::timestamp)
        )
      ORDER BY m."dateUtc"
      `,
      params.clubExt,
      params.leagueExt,
      params.seasonCode,
      params.from.toISOString(),
      params.to.toISOString(),
    );
    return rows.map((r) => ({
      ext: Number(r.ext),
      kickoffAt: r.kickoffAt as Date,
      timeSet: str(r.localHour) !== null,
      status: (r.status as string | null) ?? null,
      minute: num(r.minute),
      homeScore: num(r.homeScore),
      awayScore: num(r.awayScore),
      stage: (r.stage as string | null) ?? null,
      roundNumber: num(r.roundNumber),
      roundName: (r.roundName as string | null) ?? null,
      stadium: r.stadium,
      leagueExt: Number(r.leagueExt),
      leagueName: r.leagueName,
      home: team(r, 'home'),
      away: team(r, 'away'),
    }));
  }

  /** Every finished league match of the season, any team: what the form column is worked out from. */
  async leagueResults(
    db: Db,
    params: { leagueExt: number; seasonCode: string },
  ): Promise<FinishedResult[]> {
    const rows = await db.$queryRawUnsafe<Record<string, unknown>[]>(
      `
      SELECT ht."externalNumericId" AS "homeExt", aw."externalNumericId" AS "awayExt",
             m."homeScore" AS "homeScore", m."awayScore" AS "awayScore", m."dateUtc" AS "kickoffAt"
      FROM "Match" m
      JOIN "League" l ON l.id = m."leagueId"
      JOIN "Season" se ON se.id = m."seasonId"
      JOIN "Team" ht ON ht.id = m."homeTeamId"
      JOIN "Team" aw ON aw.id = m."awayTeamId"
      WHERE l."externalNumericId" = $1::int AND se.code = $2::text AND m.status = 'FINISHED'
        AND m."homeScore" IS NOT NULL AND m."awayScore" IS NOT NULL AND m."dateUtc" IS NOT NULL
      `,
      params.leagueExt,
      params.seasonCode,
    );
    return rows.map((r) => ({
      homeExt: Number(r.homeExt),
      awayExt: Number(r.awayExt),
      homeScore: Number(r.homeScore),
      awayScore: Number(r.awayScore),
      kickoffAt: r.kickoffAt as Date,
    }));
  }

  /** The league table as the website shows it: the regular season's standings. */
  async standings(
    db: Db,
    params: { leagueExt: number; seasonCode: string },
  ): Promise<SiteStanding[]> {
    const rows = await db.$queryRawUnsafe<Record<string, unknown>[]>(
      `
      SELECT t."externalNumericId" AS ext, t.name AS name, t."fullName" AS "fullName",
             t."logoUrl" AS "logoUrl", md.url AS "logoPath", md.filename AS "logoFile",
             sv.endpoint AS "logoHost",
             s.position, s.points, s."gamesCount", s.wins, s.draws, s.losses,
             s."goalsFor", s."goalsAgainst"
      FROM "LeagueStanding" s
      JOIN "League" l ON l.id = s."leagueId"
      JOIN "Season" se ON se.id = s."seasonId"
      JOIN "Team" t ON t.id = s."teamId"
      LEFT JOIN "Media" md ON md.id = t."logoMediaId"
      LEFT JOIN "Server" sv ON sv.id = md."serverId"
      WHERE l."externalNumericId" = $1::int AND se.code = $2::text AND s.stage = 'REGULAR_SEASON'
      ORDER BY s.position
      `,
      params.leagueExt,
      params.seasonCode,
    );
    return rows.map((r) => ({
      teamExt: Number(r.ext),
      position: Number(r.position),
      points: Number(r.points ?? 0),
      gamesCount: Number(r.gamesCount ?? 0),
      wins: Number(r.wins ?? 0),
      draws: Number(r.draws ?? 0),
      losses: Number(r.losses ?? 0),
      goalsFor: Number(r.goalsFor ?? 0),
      goalsAgainst: Number(r.goalsAgainst ?? 0),
      team: {
        ext: Number(r.ext),
        name: r.name,
        fullName: r.fullName,
        logo: siteLogoUrl(
          (r.logoUrl as string | null) ?? null,
          siteMediaUrl(str(r.logoHost), str(r.logoPath), str(r.logoFile)),
        ),
      },
    }));
  }

  /** Each player's row in the matches' statistics: what lineups are worked out from. */
  async lineups(db: Db, matchExts: readonly number[]): Promise<SiteLineupRows[]> {
    if (matchExts.length === 0) return [];
    const rows = await db.$queryRawUnsafe<Record<string, unknown>[]>(
      `
      SELECT m."externalNumericId" AS "matchExt", t."externalNumericId" AS "teamExt",
             s."sourcePlayerNumericId" AS "playerExt", p.name AS name, p."shirtNumber" AS "shirtNumber",
             p."positionPrimary"::text AS position, s."minutesPlayed" AS "minutesPlayed",
             s."subIn" AS "subIn", s."subOut" AS "subOut"
      FROM "MatchPlayerStats" s
      JOIN "Match" m ON m.id = s."matchId"
      JOIN "Team" t ON t.id = s."teamId"
      LEFT JOIN "Player" p ON p.id = s."playerId"
      WHERE m."externalNumericId" = ANY($1::int[])
      `,
      [...matchExts],
    );
    return rows.map((r) => ({
      matchExt: Number(r.matchExt),
      teamExt: Number(r.teamExt),
      playerExt: num(r.playerExt),
      name: r.name,
      shirtNumber: num(r.shirtNumber),
      position: str(r.position),
      minutesPlayed: num(r.minutesPlayed),
      subIn: num(r.subIn),
      subOut: num(r.subOut),
    }));
  }

  async teamStats(db: Db, matchExts: readonly number[]): Promise<SiteTeamStats[]> {
    if (matchExts.length === 0) return [];
    const rows = await db.$queryRawUnsafe<Record<string, unknown>[]>(
      `
      SELECT m."externalNumericId" AS "matchExt", t."externalNumericId" AS "teamExt",
             s."ballPossessionPct"::float8 AS "ballPossessionPct", s."totalScoringAtt" AS "totalScoringAtt",
             s."shotsOnTarget" AS "shotsOnTarget", s.corners, s."foulsCommitted" AS "foulsCommitted",
             s.offsides, s."yellowCards" AS "yellowCards", s."redCards" AS "redCards"
      FROM "MatchTeamStats" s
      JOIN "Match" m ON m.id = s."matchId"
      JOIN "Team" t ON t.id = s."teamId"
      WHERE m."externalNumericId" = ANY($1::int[])
      `,
      [...matchExts],
    );
    return rows.map((r) => ({
      matchExt: Number(r.matchExt),
      teamExt: Number(r.teamExt),
      ballPossessionPct: num(r.ballPossessionPct),
      totalScoringAtt: num(r.totalScoringAtt),
      shotsOnTarget: num(r.shotsOnTarget),
      corners: num(r.corners),
      foulsCommitted: num(r.foulsCommitted),
      offsides: num(r.offsides),
      yellowCards: num(r.yellowCards),
      redCards: num(r.redCards),
    }));
  }

  /**
   * The public highlights, newest first, as the website's highlights page lists them. All of
   * them: one missing from this list is taken off the app's.
   */
  async highlights(db: Db): Promise<SiteHighlightRow[]> {
    const rows = await db.$queryRawUnsafe<Record<string, unknown>[]>(
      `
      SELECT h.id::text AS id, h.title, h."youtubeUrl" AS "youtubeUrl",
             h."durationSeconds" AS "durationSeconds", h."isFeatured" AS "isFeatured",
             h."publishedAt" AS "publishedAt", h."createdAt" AS "createdAt",
             md.url AS "coverPath", md.filename AS "coverFile", sv.endpoint AS "coverHost"
      FROM "MatchHighlight" h
      LEFT JOIN "Media" md ON md.id = h."coverMediaId"
      LEFT JOIN "Server" sv ON sv.id = md."serverId"
      WHERE h.visibility::text = 'PUBLIC' AND h."videoSource"::text = 'YOUTUBE'
      ORDER BY COALESCE(h."publishedAt", h."createdAt") DESC
      `,
    );
    return rows.map((r) => ({
      id: String(r.id),
      title: r.title,
      youtubeUrl: str(r.youtubeUrl),
      durationSeconds: num(r.durationSeconds),
      isFeatured: r.isFeatured === true,
      publishedAt: (r.publishedAt as Date | null) ?? null,
      createdAt: r.createdAt as Date,
      coverUrl: siteMediaUrl(str(r.coverHost), str(r.coverPath), str(r.coverFile)),
    }));
  }
}

function num(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const n = typeof value === 'bigint' ? Number(value) : Number(value);
  return Number.isFinite(n) ? n : null;
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function team(r: Record<string, unknown>, side: 'home' | 'away'): SiteTeam {
  return {
    ext: Number(r[`${side}Ext`]),
    name: r[`${side}Name`],
    fullName: r[`${side}FullName`],
    logo: siteLogoUrl(
      str(r[`${side}LogoUrl`]),
      siteMediaUrl(
        str(r[`${side}LogoHost`]),
        str(r[`${side}LogoPath`]),
        str(r[`${side}LogoFile`]),
      ),
    ),
  };
}
