import { describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '@/shared/database/prisma.service';
import type { MediaService } from '../media/media.service';
import { FollowsService } from './follows.service';
import { SquadService, type PlayerRow } from './squad.service';

/**
 * The players a supporter follows, over a fake database: each must read as the squad shows
 * them, so "My players" and the squad screen never tell two stories about one player.
 */

const COPY = 'media/club-site/0123456789abcdef0123456789abcdef';

function row(slug: string, overrides: Partial<PlayerRow>): PlayerRow {
  return {
    id: `id-${slug}`,
    slug,
    teamId: 'club',
    squadNumber: 7,
    position: 'defender',
    detailedPosition: null,
    photoUrl: null,
    dateOfBirth: null,
    photoAssetId: null,
    nationality: null,
    heightCm: null,
    appearances: 0,
    goals: 0,
    assists: 0,
    isActive: true,
    joinedOn: null,
    externalRef: null,
    clubSiteId: null,
    version: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
    translations: [],
    ...overrides,
  };
}

function service(players: PlayerRow[]) {
  const assets: Record<string, string> = { copy: COPY, upload: 'media/uploads/own' };
  const prisma = {
    playerFollow: {
      findMany: vi.fn(() => Promise.resolve(players.map((player) => ({ player })))),
    },
    mediaAsset: {
      findMany: vi.fn(
        (args: { where: { id: { in: string[] }; storageKey: { startsWith: string } } }) =>
          Promise.resolve(
            args.where.id.in
              .filter((id) => assets[id]?.startsWith(args.where.storageKey.startsWith))
              .map((id) => ({ id })),
          ),
      ),
    },
    country: { findMany: vi.fn(() => Promise.resolve([])) },
  } as unknown as PrismaService;
  const media = {
    resolve: (id: string) => Promise.resolve({ url: `https://cdn.test/${id}`, altText: null }),
  } as unknown as MediaService;
  return new FollowsService(prisma, new SquadService(prisma, media));
}

describe('FollowsService.list', () => {
  it('gives each followed player as the squad does: photo, kit photo, detailed position and figures', async () => {
    const list = await service([
      row('back', {
        photoAssetId: 'copy',
        detailedPosition: 'RB',
        appearances: 14,
        goals: 1,
        assists: 3,
        translations: [
          {
            playerId: 'id-back',
            locale: 'ar',
            fullName: 'ظهير',
            shortName: 'ظهير',
            biography: null,
          },
        ],
      }),
      row('own', {
        photoAssetId: 'upload',
        translations: [
          {
            playerId: 'id-own',
            locale: 'ar',
            fullName: 'لاعب',
            shortName: 'لاعب',
            biography: null,
          },
        ],
      }),
    ]).list('user', 'ar');

    expect(list).toEqual([
      {
        slug: 'back',
        fullName: 'ظهير',
        shortName: 'ظهير',
        squadNumber: 7,
        position: 'defender',
        detailedPosition: 'RB',
        photo: { url: 'https://cdn.test/copy', altText: null },
        kitPhoto: true,
        appearances: 14,
        goals: 1,
        assists: 3,
        locale: 'ar',
        isFallbackLocale: false,
      },
      expect.objectContaining({
        slug: 'own',
        photo: { url: 'https://cdn.test/upload', altText: null },
        kitPhoto: false,
        detailedPosition: null,
      }),
    ]);
  });

  it('names a player with no Arabic name in English for an Arabic reader, as the squad does', async () => {
    const [followed] = await service([
      row('signing', {
        translations: [
          {
            playerId: 'id-signing',
            locale: 'he',
            fullName: 'שחקן',
            shortName: 'שחקן',
            biography: null,
          },
          {
            playerId: 'id-signing',
            locale: 'en',
            fullName: 'New Signing',
            shortName: 'Signing',
            biography: null,
          },
        ],
      }),
    ]).list('user', 'ar');
    expect(followed).toMatchObject({
      fullName: 'New Signing',
      locale: 'en',
      isFallbackLocale: true,
    });
  });
});
