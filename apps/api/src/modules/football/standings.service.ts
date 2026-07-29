import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { resolveTranslation } from '../content/locale';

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

  async table(
    locale: string,
  ): Promise<{ competition: string | null; season: string | null; rows: StandingRowView[] }> {
    const season = await this.prisma.season.findFirst({
      where: { isCurrent: true },
      include: { competition: { include: { translations: true } } },
    });
    if (!season) return { competition: null, season: null, rows: [] };

    const rows = await this.prisma.standingRow.findMany({
      where: { seasonId: season.id },
      orderBy: { position: 'asc' },
      include: { team: { include: { translations: true } } },
    });

    const competition = resolveTranslation(season.competition.translations, locale);

    return {
      competition: competition?.translation.name ?? null,
      season: season.label,
      rows: rows.map((row) => {
        const team = resolveTranslation(row.team.translations, locale);
        return {
          position: row.position,
          teamSlug: row.team.slug,
          teamName: team?.translation.name ?? row.team.slug,
          teamShortName: team?.translation.shortName ?? row.team.slug,
          crestUrl: row.team.crestUrl,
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
