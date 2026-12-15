import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { resolveTranslation } from '../content/locale';
import { publicCrestUrl } from './crests/crest';

export interface StandingRowView {
  position: number;
  teamSlug: string;
  teamName: string;
  teamShortName: string;
  crestUrl: string | null;
  isClub: boolean;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  pointsDeducted: number;
  recentForm: string[];
}

@Injectable()
export class StandingsService {
  constructor(private readonly prisma: PrismaService) {}

  async table(locale: string): Promise<{
    competition: string | null;
    competitionSlug: string | null;
    season: string | null;
    rows: StandingRowView[];
  }> {
    let season = await this.prisma.season.findFirst({
      where: { isCurrent: true },
      include: { competition: { include: { translations: true } } },
    });
    if (!season) return { competition: null, competitionSlug: null, season: null, rows: [] };

    let rows = await this.prisma.standingRow.findMany({
      where: { seasonId: season.id },
      orderBy: { position: 'asc' },
      include: { team: { include: { translations: true } } },
    });

    // Between seasons the current season exists but nobody has kicked a ball, and a table
    // of fourteen zeros tells a supporter nothing. Until the first round is played, show
    // the previous season's final table under its own honest label — which is what the
    // football apps supporters already use do during the summer break. The current season
    // takes over the moment it has a played match, not on a date.
    if (rows.every((row) => row.played === 0)) {
      const previous = await this.prisma.season.findFirst({
        where: {
          competitionId: season.competitionId,
          standings: { some: { played: { gt: 0 } } },
        },
        // Labels are "2025/26"-shaped, so lexicographic order is chronological order.
        orderBy: { label: 'desc' },
        include: { competition: { include: { translations: true } } },
      });
      if (previous) {
        season = previous;
        rows = await this.prisma.standingRow.findMany({
          where: { seasonId: previous.id },
          orderBy: { position: 'asc' },
          include: { team: { include: { translations: true } } },
        });
      }
    }

    const competition = resolveTranslation(season.competition.translations, locale);

    return {
      competition: competition?.translation.name ?? null,
      competitionSlug: season.competition.slug,
      season: season.label,
      rows: rows.map((row) => {
        const team = resolveTranslation(row.team.translations, locale);
        return {
          position: row.position,
          teamSlug: row.team.slug,
          teamName: team?.translation.name ?? row.team.slug,
          teamShortName: team?.translation.shortName ?? row.team.slug,
          crestUrl: publicCrestUrl(row.team.crestUrl),
          isClub: row.team.isClub,
          played: row.played,
          won: row.won,
          drawn: row.drawn,
          lost: row.lost,
          goalsFor: row.goalsFor,
          goalsAgainst: row.goalsAgainst,
          // Derived rather than stored: a stored difference can disagree with the two
          // columns beside it, and a table that does not add up is worse than none.
          goalDifference: row.goalsFor - row.goalsAgainst,
          points: row.points,
          pointsDeducted: row.pointsDeducted,
          recentForm: row.recentForm,
        };
      }),
    };
  }
}
