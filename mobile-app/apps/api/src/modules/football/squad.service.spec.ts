import { describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '@/shared/database/prisma.service';
import type { MediaService } from '../media/media.service';
import { SquadService, resolvePlayerTranslation, type PlayerRow } from './squad.service';

/**
 * The squad and a player's page, over a fake database: what the apps are told about each
 * player beyond the row itself. club-site-players.integration.spec.ts runs the squad against
 * Postgres.
 */

const COPY = 'media/club-site/0123456789abcdef0123456789abcdef';
const UPLOAD = 'media/uploads/editor-photo';

/** Media assets by id: a copy of the website's photo, an editor's upload, one not yet ready. */
const ASSETS: Record<string, { storageKey: string; ready: boolean }> = {
  copy: { storageKey: COPY, ready: true },
  upload: { storageKey: UPLOAD, ready: true },
  pending: { storageKey: `${COPY}-pending`, ready: false },
};

const COUNTRIES = [
  // As the website's countries are: most have no Hebrew name.
  { code: 'RO', nameAr: 'رومانيا', nameHe: null, nameEn: 'Romania', updatedAt: new Date() },
  { code: 'IL', nameAr: 'إسرائيل', nameHe: 'ישראל', nameEn: 'Israel', updatedAt: new Date() },
];

function player(slug: string, overrides: Partial<PlayerRow> = {}): PlayerRow {
  return {
    id: `id-${slug}`,
    slug,
    teamId: 'club',
    squadNumber: 1,
    position: 'goalkeeper',
    detailedPosition: null,
    photoUrl: null,
    dateOfBirth: null,
    photoAssetId: null,
    nationality: null,
    heightCm: null,
    appearances: 14,
    goals: 1,
    assists: 2,
    isActive: true,
    joinedOn: null,
    externalRef: null,
    clubSiteId: null,
    version: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
    translations: [
      {
        playerId: `id-${slug}`,
        locale: 'ar',
        fullName: `لاعب ${slug}`,
        shortName: slug,
        biography: 'سيرة',
      },
      {
        playerId: `id-${slug}`,
        locale: 'he',
        fullName: `שחקן ${slug}`,
        shortName: slug,
        biography: null,
      },
      {
        playerId: `id-${slug}`,
        locale: 'en',
        fullName: `Player ${slug}`,
        shortName: slug,
        biography: 'Bio',
      },
    ],
    ...overrides,
  };
}

interface In<T> {
  in: T[];
}

function service(rows: PlayerRow[]) {
  const prisma = {
    player: {
      findMany: vi.fn(() => Promise.resolve(rows)),
      findFirst: vi.fn((args: { where: { slug: string } }) =>
        Promise.resolve(rows.find((r) => r.slug === args.where.slug) ?? null),
      ),
    },
    mediaAsset: {
      findMany: vi.fn(
        (args: { where: { id: In<string>; storageKey: { startsWith: string } } }) =>
          Promise.resolve(
            args.where.id.in
              .filter((id) =>
                ASSETS[id]?.storageKey.startsWith(args.where.storageKey.startsWith),
              )
              .map((id) => ({ id })),
          ),
      ),
    },
    country: {
      findMany: vi.fn((args: { where: { code: In<string> } }) =>
        Promise.resolve(COUNTRIES.filter((c) => args.where.code.in.includes(c.code))),
      ),
    },
  } as unknown as PrismaService;
  const media = {
    resolve: (id: string) =>
      Promise.resolve(
        ASSETS[id]?.ready ? { url: `https://cdn.test/${id}`, altText: null } : null,
      ),
  } as unknown as MediaService;
  return new SquadService(prisma, media);
}

async function squadOf(rows: PlayerRow[], locale: string) {
  const { positions } = await service(rows).squad(locale);
  return new Map(positions.flatMap((g) => g.players).map((p) => [p.slug, p]));
}

describe('SquadService', () => {
  it("tells the club website's studio photo in the kit from any other photo", async () => {
    const squad = await squadOf(
      [
        player('kit', { photoAssetId: 'copy' }),
        player('upload', { photoAssetId: 'upload' }),
        player('none'),
        player('unready', { photoAssetId: 'pending' }),
      ],
      'en',
    );
    expect(squad.get('kit')).toMatchObject({
      photo: { url: 'https://cdn.test/copy' },
      kitPhoto: true,
    });
    expect(squad.get('upload')).toMatchObject({
      photo: { url: 'https://cdn.test/upload' },
      kitPhoto: false,
    });
    expect(squad.get('none')).toMatchObject({ photo: null, kitPhoto: false });
    // A copy that cannot be shown is no photo at all, in the kit or not.
    expect(squad.get('unready')).toMatchObject({ photo: null, kitPhoto: false });
  });

  it('names the country as the club website does, in the language asked for or as it falls back', async () => {
    const rows = [
      player('romanian', { nationality: 'RO' }),
      player('israeli', { nationality: 'IL' }),
      player('unnamed', { nationality: 'GW' }),
      player('stateless'),
    ];
    const name = async (locale: string) => {
      const squad = await squadOf(rows, locale);
      return rows.map(({ slug }) => [
        slug,
        squad.get(slug)?.nationality,
        squad.get(slug)?.nationalityName,
      ]);
    };

    expect(await name('ar')).toEqual([
      ['romanian', 'RO', 'رومانيا'],
      ['israeli', 'IL', 'إسرائيل'],
      ['unnamed', 'GW', null],
      ['stateless', null, null],
    ]);
    // No Hebrew name for Romania: the English one, as the website shows a Hebrew reader.
    expect(await name('he')).toEqual([
      ['romanian', 'RO', 'Romania'],
      ['israeli', 'IL', 'ישראל'],
      ['unnamed', 'GW', null],
      ['stateless', null, null],
    ]);
  });

  it("carries the club website's detailed position beside the group", async () => {
    const squad = await squadOf(
      [player('back', { position: 'defender', detailedPosition: 'RB' }), player('entered')],
      'ar',
    );
    expect(squad.get('back')).toMatchObject({ position: 'defender', detailedPosition: 'RB' });
    expect(squad.get('entered')).toMatchObject({ detailedPosition: null });
  });

  it('gives a player page the same, and the biography of the name it shows', async () => {
    const page = await service([
      player('kit', {
        photoAssetId: 'copy',
        nationality: 'RO',
        detailedPosition: 'GK',
        translations: [
          {
            playerId: 'id-kit',
            locale: 'he',
            fullName: 'שחקן',
            shortName: 'שחקן',
            biography: 'ביו',
          },
          {
            playerId: 'id-kit',
            locale: 'en',
            fullName: 'Player',
            shortName: 'Player',
            biography: 'Bio',
          },
        ],
      }),
    ]).player('kit', 'ar');
    expect(page).toMatchObject({
      kitPhoto: true,
      nationalityName: 'رومانيا',
      detailedPosition: 'GK',
      fullName: 'Player',
      biography: 'Bio',
      locale: 'en',
      isFallbackLocale: true,
    });
  });
});

describe('resolvePlayerTranslation', () => {
  const names = (...locales: string[]) => locales.map((locale) => ({ locale }));

  it('falls back to English before the other right-to-left script, as the club website does', () => {
    expect(resolvePlayerTranslation(names('he', 'en'), 'ar')).toMatchObject({
      servedLocale: 'en',
      isFallback: true,
    });
    expect(resolvePlayerTranslation(names('ar', 'en'), 'he')).toMatchObject({
      servedLocale: 'en',
      isFallback: true,
    });
  });

  it('serves the language asked for, and without English falls back as every other text does', () => {
    expect(resolvePlayerTranslation(names('ar', 'he', 'en'), 'he')).toMatchObject({
      servedLocale: 'he',
      isFallback: false,
    });
    expect(resolvePlayerTranslation(names('he'), 'ar')).toMatchObject({
      servedLocale: 'he',
      isFallback: true,
    });
    expect(resolvePlayerTranslation(names('ar', 'he'), 'en')).toMatchObject({
      servedLocale: 'ar',
      isFallback: true,
    });
    expect(resolvePlayerTranslation([], 'ar')).toBeNull();
  });
});
