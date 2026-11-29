import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { AppError } from '@/shared/errors/error-codes';
import { resolveTranslation } from '../content/locale';
import { FootballService, type MatchView } from './football.service';

export interface MatchEventView {
  id: string;
  type: string;
  minute: number;
  stoppageMinute: number | null;
  /** Which side, so the timeline can lay events out on the correct edge. */
  side: 'home' | 'away' | null;
  playerName: string | null;
  relatedPlayerName: string | null;
  note: string | null;
}

export interface LineupEntryView {
  playerName: string;
  squadNumber: number | null;
  isStarting: boolean;
  isCaptain: boolean;
  position: string | null;
}

export interface TeamStatsView {
  possessionPercent: number | null;
  shots: number | null;
  shotsOnTarget: number | null;
  corners: number | null;
  fouls: number | null;
  offsides: number | null;
  yellowCards: number | null;
  redCards: number | null;
}

export interface MatchDetailView extends MatchView {
  events: MatchEventView[];
  lineup: { home: LineupEntryView[]; away: LineupEntryView[] };
  stats: { home: TeamStatsView; away: TeamStatsView } | null;
}

@Injectable()
export class MatchDetailService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly football: FootballService,
  ) {}

  async detail(id: string, locale: string): Promise<MatchDetailView> {
    const match = await this.prisma.match.findUnique({
      where: { id },
      include: {
        homeTeam: { include: { translations: true } },
        awayTeam: { include: { translations: true } },
        season: { include: { competition: { include: { translations: true } } } },
        events: {
          // Deleted events are excluded from the public timeline but retained in the
          // table: a correction must be auditable even though supporters should not see
          // a goal appear and vanish.
          where: { deletedAt: null },
          orderBy: [
            { minute: 'asc' },
            // Stoppage time sorts within its minute: 45' happens before 45+2'.
            // Without this the two are separated only by createdAt, so an operator
            // catching up — entering the 45+2 substitution and then the 45' card —
            // produced a public timeline in the wrong order. `nulls: 'first'` because
            // a null stoppage *is* the start of the minute, and Postgres sorts NULLs
            // last by default, which would put 45' after 45+2'.
            { stoppageMinute: { sort: 'asc', nulls: 'first' } },
            { createdAt: 'asc' },
          ],
        },
        lineup: true,
        teamStats: true,
      },
    });
    if (!match) throw AppError.notFound('Match');

    const base = this.football.toPublicView(match, locale);

    // Player names are resolved in bulk rather than per event — a busy match has thirty
    // events and issuing thirty queries to render one screen is how a match-day page
    // becomes the slowest in the app.
    const playerIds = [
      ...new Set(
        match.events
          .flatMap((e) => [e.playerId, e.relatedPlayerId])
          .filter((v): v is string => !!v),
      ),
    ];
    const players = playerIds.length
      ? await this.prisma.player.findMany({
          where: { id: { in: playerIds } },
          include: { translations: true },
        })
      : [];
    const nameOf = (playerId: string | null): string | null => {
      if (!playerId) return null;
      const player = players.find((p) => p.id === playerId);
      if (!player) return null;
      return resolveTranslation(player.translations, locale)?.translation.shortName ?? null;
    };

    const sideOf = (teamId: string | null): 'home' | 'away' | null => {
      if (!teamId) return null;
      if (teamId === match.homeTeamId) return 'home';
      if (teamId === match.awayTeamId) return 'away';
      return null;
    };

    const lineupFor = (teamId: string): LineupEntryView[] =>
      match.lineup
        .filter((entry) => entry.teamId === teamId)
        .sort((a, b) => {
          if (a.isStarting !== b.isStarting) return a.isStarting ? -1 : 1;
          return (a.squadNumber ?? 99) - (b.squadNumber ?? 99);
        })
        .map((entry) => ({
          playerName: entry.playerName ?? nameOf(entry.playerId) ?? '—',
          squadNumber: entry.squadNumber,
          isStarting: entry.isStarting,
          isCaptain: entry.isCaptain,
          position: entry.position,
        }));

    const statsFor = (teamId: string): TeamStatsView | null => {
      const row = match.teamStats.find((s) => s.teamId === teamId);
      if (!row) return null;
      return {
        possessionPercent: row.possessionPercent,
        shots: row.shots,
        shotsOnTarget: row.shotsOnTarget,
        corners: row.corners,
        fouls: row.fouls,
        offsides: row.offsides,
        yellowCards: row.yellowCards,
        redCards: row.redCards,
      };
    };

    const homeStats = statsFor(match.homeTeamId);
    const awayStats = statsFor(match.awayTeamId);

    return {
      ...base,
      events: match.events.map((event) => ({
        id: event.id,
        type: event.type,
        minute: event.minute,
        stoppageMinute: event.stoppageMinute,
        side: sideOf(event.teamId),
        playerName: nameOf(event.playerId),
        relatedPlayerName: nameOf(event.relatedPlayerId),
        note: event.note,
      })),
      lineup: {
        home: lineupFor(match.homeTeamId),
        away: lineupFor(match.awayTeamId),
      },
      // Null rather than a pair of empty objects: "no statistics recorded" and "all
      // statistics were zero" are different, and the UI must be able to tell them apart.
      stats: homeStats && awayStats ? { home: homeStats, away: awayStats } : null,
    };
  }
}
