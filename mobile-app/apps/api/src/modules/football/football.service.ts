import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { resolveTranslation } from '../content/locale';
import { publicCrestUrl } from './crests/crest';
import { localizedVenueName } from './venue-names';

export interface MatchTeam {
  slug: string;
  name: string;
  shortName: string;
  crestUrl: string | null;
  isClub: boolean;
}

export interface MatchView {
  id: string;
  kickoffAt: string;
  status: string;
  minute: number | null;
  homeScore: number | null;
  awayScore: number | null;
  venueName: string | null;
  round: string | null;
  competition: string | null;
  /** The competition's stable key, for the client to show its badge. See MatchViewDto. */
  competitionSlug: string;
  homeTeam: MatchTeam;
  awayTeam: MatchTeam;
}

@Injectable()
export class FootballService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly include = {
    homeTeam: { include: { translations: true } },
    awayTeam: { include: { translations: true } },
    season: { include: { competition: { include: { translations: true } } } },
  } as const;

  /**
   * The next match, or the one in progress.
   *
   * A live match outranks an upcoming one: during a game that is the only fixture the
   * supporter cares about, and showing them next week's away trip while this one is at
   * 1–1 would be absurd.
   */
  async nextMatch(locale: string): Promise<MatchView | null> {
    const live = await this.prisma.match.findFirst({
      where: { status: { in: ['live', 'half_time'] } },
      orderBy: { kickoffAt: 'asc' },
      include: this.include,
    });
    if (live) return this.toView(live, locale);

    // A match whose kick-off time has passed but which the operator has not started yet
    // is still the match a supporter came to see.
    //
    // Without the grace window this filter was `kickoffAt >= now`, so at 20:00:01 on match
    // day the card silently switched to the fixture a fortnight away — at exactly the
    // moment every supporter opens the app — and switched back whenever somebody in the
    // ground remembered to press "Kick off". Verified against the running API before it
    // was changed: pushing the soonest kick-off two minutes into the past made the next
    // match jump six days forward.
    //
    // Three hours is a match plus a realistic delay. Beyond that, a fixture nobody ever
    // started is not "next" either — it is a data problem, and continuing to advertise it
    // would hide that.
    const graceStart = new Date(Date.now() - 3 * 60 * 60 * 1000);

    const upcoming = await this.prisma.match.findFirst({
      where: { status: 'scheduled', kickoffAt: { gte: graceStart } },
      orderBy: { kickoffAt: 'asc' },
      include: this.include,
    });
    return upcoming ? this.toView(upcoming, locale) : null;
  }

  async fixtures(locale: string, limit: number): Promise<MatchView[]> {
    const rows = await this.prisma.match.findMany({
      where: { status: { in: ['scheduled', 'postponed'] }, kickoffAt: { gte: new Date() } },
      orderBy: { kickoffAt: 'asc' },
      take: limit,
      include: this.include,
    });
    return rows.map((row) => this.toView(row, locale));
  }

  async results(locale: string, limit: number): Promise<MatchView[]> {
    const rows = await this.prisma.match.findMany({
      where: { status: 'finished' },
      orderBy: { kickoffAt: 'desc' },
      take: limit,
      include: this.include,
    });
    return rows.map((row) => this.toView(row, locale));
  }

  /** Shared with MatchDetailService so the two cannot describe the same match differently. */
  toPublicView(row: Parameters<FootballService['toView']>[0], locale: string): MatchView {
    return this.toView(row, locale);
  }

  private toView(
    row: {
      id: string;
      kickoffAt: Date;
      status: string;
      minute: number | null;
      homeScore: number | null;
      awayScore: number | null;
      venueName: string | null;
      round: string | null;
      homeTeam: {
        slug: string;
        crestUrl: string | null;
        isClub: boolean;
        translations: { locale: string; name: string; shortName: string }[];
      };
      awayTeam: {
        slug: string;
        crestUrl: string | null;
        isClub: boolean;
        translations: { locale: string; name: string; shortName: string }[];
      };
      season: {
        competition: { slug: string; translations: { locale: string; name: string }[] };
      };
    },
    locale: string,
  ): MatchView {
    const team = (t: typeof row.homeTeam): MatchTeam => {
      const resolved = resolveTranslation(t.translations, locale);
      return {
        slug: t.slug,
        // Falls back to the slug rather than an empty string: an unnamed team on a
        // scoreline is worse than an ugly one.
        name: resolved?.translation.name ?? t.slug,
        shortName: resolved?.translation.shortName ?? t.slug,
        crestUrl: publicCrestUrl(t.crestUrl),
        isClub: t.isClub,
      };
    };

    const competition = resolveTranslation(row.season.competition.translations, locale);

    return {
      id: row.id,
      // Always UTC on the wire; the client renders in the supporter's own zone.
      kickoffAt: row.kickoffAt.toISOString(),
      status: row.status,
      minute: row.minute,
      homeScore: row.homeScore,
      awayScore: row.awayScore,
      // The feed names grounds in English; the supporter reads theirs in their language.
      venueName: localizedVenueName(row.venueName, locale),
      round: row.round,
      competition: competition?.translation.name ?? null,
      competitionSlug: row.season.competition.slug,
      homeTeam: team(row.homeTeam),
      awayTeam: team(row.awayTeam),
    };
  }
}
