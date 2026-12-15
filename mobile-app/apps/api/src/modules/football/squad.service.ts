import { Injectable } from '@nestjs/common';
import type { Country, Prisma } from '@prisma/client';

import { PrismaService } from '@/shared/database/prisma.service';
import { AppError } from '@/shared/errors/error-codes';
import { resolveTranslation, type Translated } from '../content/locale';
import { MediaService } from '../media/media.service';
import { CLUB_SITE_COPY_PREFIX } from './club-site-feed/club-site.mapping';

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
  /** The club website's detailed position ("CB", "ST"), or null. */
  detailedPosition: string | null;
  fullName: string;
  shortName: string;
  photo: Photo | null;
  /** Whether `photo` is the club website's studio photo in the kit, as a lineup's kitPhoto. */
  kitPhoto: boolean;
  nationality: string | null;
  /** The country of `nationality` by the club website's name for it, or null. */
  nationalityName: string | null;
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

/** A player as read for a view: the row and every language of their name. */
export type PlayerRow = Prisma.PlayerGetPayload<{ include: { translations: true } }>;

/**
 * A player's name in the reader's language, else in English, else as every other text falls
 * back (resolveTranslation). The club website falls back to English first (its localizedText),
 * so a reader of Arabic or Hebrew is never shown a name in the other right-to-left script while
 * the website shows them the English one.
 */
export function resolvePlayerTranslation<T extends Translated>(
  translations: readonly T[],
  requested: string,
): { translation: T; servedLocale: string; isFallback: boolean } | null {
  if (!translations.some((t) => t.locale === requested)) {
    const english = translations.find((t) => t.locale === 'en');
    if (english) return { translation: english, servedLocale: 'en', isFallback: true };
  }
  return resolveTranslation(translations, requested);
}

/**
 * A country by name in the reader's language, else as the club website's player page falls
 * back (its localizedText): English, then Arabic, then Hebrew. The website has no Hebrew name
 * for most countries, and shows a Hebrew reader the English one.
 */
function countryName(country: Country | undefined, locale: string): string | null {
  if (!country) return null;
  const inLocale =
    locale === 'ar' ? country.nameAr : locale === 'he' ? country.nameHe : country.nameEn;
  return inLocale ?? country.nameEn ?? country.nameAr ?? country.nameHe ?? null;
}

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
      orderBy: [{ squadNumber: { sort: 'asc', nulls: 'last' } }],
      include: { translations: true },
    });

    const resolved = await this.views(rows, locale);
    // Within each position as the club website's squad page orders its players: by shirt
    // number, those without one last, then by name in the reader's language. Two players can
    // share a number there, and the order between them is then the same as on the website.
    const byName = new Intl.Collator(locale);
    const views = resolved
      .filter((view): view is PlayerView => view !== null)
      .sort(
        (a, b) =>
          (a.squadNumber ?? 999) - (b.squadNumber ?? 999) ||
          byName.compare(a.fullName, b.fullName),
      );

    const grouped = POSITION_ORDER.map((position) => ({
      position,
      players: views.filter((view) => view.position === position),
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

    const [base] = await this.views([row], locale);
    if (!base) throw AppError.notFound('Player');

    const resolved = resolvePlayerTranslation(row.translations, locale)!;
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

  /**
   * Players as the apps show them, in the order given; null for one with no name in any
   * language. The squad, a player's page and the players a supporter follows all show them
   * this way. Resolved together rather than one await per row: signing is cheap, but a serial
   * loop over a full squad turns a fast query into a slow response.
   */
  async views(rows: readonly PlayerRow[], locale: string): Promise<(PlayerView | null)[]> {
    const photoIds = [
      ...new Set(rows.flatMap((r) => (r.photoAssetId ? [r.photoAssetId] : []))),
    ];
    const codes = [...new Set(rows.flatMap((r) => (r.nationality ? [r.nationality] : [])))];
    const [kitPhotos, countries] = await Promise.all([
      // A photo copied from the club website is its studio photo in the club's kit, cut out
      // on a transparent ground, as a lineup tells it (match-detail.service.ts).
      photoIds.length > 0
        ? this.prisma.mediaAsset.findMany({
            where: { id: { in: photoIds }, storageKey: { startsWith: CLUB_SITE_COPY_PREFIX } },
            select: { id: true },
          })
        : [],
      codes.length > 0 ? this.prisma.country.findMany({ where: { code: { in: codes } } }) : [],
    ]);
    const inKit = new Set(kitPhotos.map((a) => a.id));
    const byCode = new Map(countries.map((c) => [c.code, c]));
    return Promise.all(rows.map((row) => this.toView(row, locale, inKit, byCode)));
  }

  private async toView(
    row: PlayerRow,
    locale: string,
    inKit: ReadonlySet<string>,
    countries: ReadonlyMap<string, Country>,
  ): Promise<PlayerView | null> {
    const resolved = resolvePlayerTranslation(row.translations, locale);
    if (!resolved) return null;

    // The media asset, not the legacy `photo_url` column. That column has never been
    // written to, so every photo an editor uploaded through the admin was resolving to
    // null here — the upload pipeline worked and nothing it produced ever reached a
    // supporter.
    const photo = row.photoAssetId ? await this.media.resolve(row.photoAssetId, locale) : null;
    return {
      id: row.id,
      slug: row.slug,
      squadNumber: row.squadNumber,
      position: row.position,
      detailedPosition: row.detailedPosition,
      fullName: resolved.translation.fullName,
      shortName: resolved.translation.shortName,
      photo,
      kitPhoto: photo !== null && inKit.has(row.photoAssetId!),
      nationality: row.nationality,
      nationalityName: row.nationality
        ? countryName(countries.get(row.nationality), locale)
        : null,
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
