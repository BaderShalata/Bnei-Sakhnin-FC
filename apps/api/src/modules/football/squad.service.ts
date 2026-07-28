import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { AppError } from '@/shared/errors/error-codes';
import { resolveTranslation } from '../content/locale';

export interface PlayerView {
  id: string;
  slug: string;
  squadNumber: number | null;
  position: string;
  fullName: string;
  shortName: string;
  photoUrl: string | null;
  nationality: string | null;
  dateOfBirth: string | null;
  heightCm: number | null;
  appearances: number;
  goals: number;
  assists: number;
  locale: string;
  isFallbackLocale: boolean;
}

export interface PlayerDetail extends PlayerView {
  biography: string | null;
  joinedOn: string | null;
}

export interface StaffView {
  id: string;
  slug: string;
  role: string;
  fullName: string;
  roleName: string;
  photoUrl: string | null;
}

/** Goalkeepers first, then out from the back. Any other order reads as arbitrary. */
const POSITION_ORDER = ['goalkeeper', 'defender', 'midfielder', 'forward'] as const;

@Injectable()
export class SquadService {
  constructor(private readonly prisma: PrismaService) {}

  async squad(locale: string): Promise<{ positions: { position: string; players: PlayerView[] }[] }> {
    const rows = await this.prisma.player.findMany({
      where: { isActive: true, team: { isClub: true } },
      orderBy: [{ squadNumber: 'asc' }],
      include: { translations: true },
    });

    const grouped = POSITION_ORDER.map((position) => ({
      position,
      players: rows
        .filter((row) => row.position === position)
        .map((row) => this.toView(row, locale))
        .filter((p): p is PlayerView => p !== null),
    // A position with no players is omitted rather than shown empty: an empty
    // "Goalkeepers" heading looks like a loading failure.
    })).filter((group) => group.players.length > 0);

    return { positions: grouped };
  }

  async player(slug: string, locale: string): Promise<PlayerDetail> {
    const row = await this.prisma.player.findFirst({
      where: { slug, isActive: true },
      include: { translations: true },
    });
    if (!row) throw AppError.notFound('Player');

    const base = this.toView(row, locale);
    if (!base) throw AppError.notFound('Player');

    const resolved = resolveTranslation(row.translations, locale)!;
    return {
      ...base,
      biography: resolved.translation.biography,
      joinedOn: row.joinedOn?.toISOString().slice(0, 10) ?? null,
    };
  }

  async staff(locale: string): Promise<StaffView[]> {
    const rows = await this.prisma.staffMember.findMany({
      where: { isActive: true, team: { isClub: true } },
      orderBy: [{ sortOrder: 'asc' }],
      include: { translations: true },
    });

    // flatMap with a conditional array rather than map+filter+predicate: the predicate
    // form needs the narrowed type to be assignable to the element type, and a Prisma
    // enum column does not satisfy that against a plain `string` field.
    return rows.flatMap<StaffView>((row) => {
      const resolved = resolveTranslation(row.translations, locale);
      if (!resolved) return [];
      return [
        {
          id: row.id,
          slug: row.slug,
          role: row.role,
          fullName: resolved.translation.fullName,
          roleName: resolved.translation.roleName,
          photoUrl: row.photoUrl,
        },
      ];
    });
  }

  private toView(
    row: {
      id: string;
      slug: string;
      squadNumber: number | null;
      position: string;
      photoUrl: string | null;
      nationality: string | null;
      dateOfBirth: Date | null;
      heightCm: number | null;
      appearances: number;
      goals: number;
      assists: number;
      translations: { locale: string; fullName: string; shortName: string; biography: string | null }[];
    },
    locale: string,
  ): PlayerView | null {
    const resolved = resolveTranslation(row.translations, locale);
    if (!resolved) return null;

    return {
      id: row.id,
      slug: row.slug,
      squadNumber: row.squadNumber,
      position: row.position,
      fullName: resolved.translation.fullName,
      shortName: resolved.translation.shortName,
      photoUrl: row.photoUrl,
      nationality: row.nationality,
      // Date only, no time: a birth date has no meaningful hour, and sending one invites
      // a timezone conversion that shifts it by a day.
      dateOfBirth: row.dateOfBirth?.toISOString().slice(0, 10) ?? null,
      heightCm: row.heightCm,
      appearances: row.appearances,
      goals: row.goals,
      assists: row.assists,
      locale: resolved.servedLocale,
      isFallbackLocale: resolved.isFallback,
    };
  }
}
