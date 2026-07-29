import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { AppError } from '@/shared/errors/error-codes';
import { resolveTranslation } from '../content/locale';
import { MediaService } from '../media/media.service';

/** A resolved image: a signed URL and the alternative text that travels with it. */
export interface Photo {
  url: string;
  altText: string | null;
}

export interface PlayerView {
  id: string;
  slug: string;
  squadNumber: number | null;
  position: string;
  fullName: string;
  shortName: string;
  photo: Photo | null;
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
  photo: Photo | null;
}

/** Goalkeepers first, then out from the back. Any other order reads as arbitrary. */
const POSITION_ORDER = ['goalkeeper', 'defender', 'midfielder', 'forward'] as const;

@Injectable()
export class SquadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: MediaService,
  ) {}

  async squad(
    locale: string,
  ): Promise<{ positions: { position: string; players: PlayerView[] }[] }> {
    const rows = await this.prisma.player.findMany({
      where: { isActive: true, team: { isClub: true } },
      orderBy: [{ squadNumber: 'asc' }],
      include: { translations: true },
    });

    // Resolved together rather than one await per row: signing is cheap, but a serial
    // loop over a full squad turns a fast query into a slow response.
    const views = await Promise.all(rows.map((row) => this.toView(row, locale)));

    const grouped = POSITION_ORDER.map((position) => ({
      position,
      players: views.filter(
        (view): view is PlayerView => view !== null && view.position === position,
      ),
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

    const base = await this.toView(row, locale);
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

    const views = await Promise.all(
      rows.map(async (row): Promise<StaffView | null> => {
        const resolved = resolveTranslation(row.translations, locale);
        // No name in any language means nothing a supporter could read, so the row is
        // dropped rather than rendered as a person with no name.
        if (!resolved) return null;
        return {
          id: row.id,
          slug: row.slug,
          role: row.role,
          fullName: resolved.translation.fullName,
          roleName: resolved.translation.roleName,
          photo: row.photoAssetId ? await this.media.resolve(row.photoAssetId, locale) : null,
        };
      }),
    );

    return views.filter((view): view is StaffView => view !== null);
  }

  private async toView(
    row: {
      id: string;
      slug: string;
      squadNumber: number | null;
      position: string;
      photoAssetId: string | null;
      nationality: string | null;
      dateOfBirth: Date | null;
      heightCm: number | null;
      appearances: number;
      goals: number;
      assists: number;
      translations: {
        locale: string;
        fullName: string;
        shortName: string;
        biography: string | null;
      }[];
    },
    locale: string,
  ): Promise<PlayerView | null> {
    const resolved = resolveTranslation(row.translations, locale);
    if (!resolved) return null;

    return {
      id: row.id,
      slug: row.slug,
      squadNumber: row.squadNumber,
      position: row.position,
      fullName: resolved.translation.fullName,
      shortName: resolved.translation.shortName,
      // The media asset, not the legacy `photo_url` column. That column has never been
      // written to, so every photo an editor uploaded through the admin was resolving to
      // null here — the upload pipeline worked and nothing it produced ever reached a
      // supporter.
      photo: row.photoAssetId ? await this.media.resolve(row.photoAssetId, locale) : null,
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
