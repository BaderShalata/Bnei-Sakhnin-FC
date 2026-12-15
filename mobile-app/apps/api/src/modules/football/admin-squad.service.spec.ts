import { describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '@/shared/database/prisma.service';
import type { AuditService } from '@/shared/audit/audit.service';
import { AppError, ErrorCode } from '@/shared/errors/error-codes';
import type { MediaService } from '../media/media.service';
import { AdminSquadService, type UpsertPlayerInput } from './admin-squad.service';

/**
 * Saving a player in our admin while the club website's squad shares a shirt.
 *
 * The website gives two of its players 16, and the squad read from it keeps both. Neither
 * may then be locked out of the admin: a save that leaves the number as it is goes through,
 * while giving a player a number someone active wears, or bringing a player back into the
 * squad in a worn shirt, is still refused.
 */

interface Row {
  id: string;
  slug: string;
  squadNumber: number | null;
  isActive: boolean;
  version: number;
}

function harness(rows: Row[]) {
  const players = new Map(rows.map((r) => [r.id, { ...r }]));
  const full = (row: Row) => ({
    ...row,
    position: 'midfielder',
    nationality: null,
    heightCm: null,
    dateOfBirth: null,
    photoAssetId: null,
    translations: [
      { locale: 'ar', fullName: `لاعب ${row.slug}`, shortName: row.slug, biography: null },
    ],
  });
  const tx = {
    player: {
      updateMany: vi.fn(
        (args: {
          where: { id: string; version: number };
          data: { squadNumber: number | null; isActive: boolean };
        }) => {
          const row = players.get(args.where.id);
          if (!row || row.version !== args.where.version) return Promise.resolve({ count: 0 });
          Object.assign(row, {
            squadNumber: args.data.squadNumber,
            isActive: args.data.isActive,
            version: row.version + 1,
          });
          return Promise.resolve({ count: 1 });
        },
      ),
    },
    playerTranslation: {
      deleteMany: vi.fn(() => Promise.resolve({ count: 0 })),
      upsert: vi.fn(() => Promise.resolve({})),
    },
  };
  const prisma = {
    player: {
      findUnique: vi.fn((args: { where: { id: string } }) => {
        const row = players.get(args.where.id);
        return Promise.resolve(row ? full(row) : null);
      }),
      findFirst: vi.fn(
        (args: {
          where: { squadNumber: number; isActive: boolean; id?: { not: string } };
        }) => {
          const clash = [...players.values()].find(
            (p) =>
              p.squadNumber === args.where.squadNumber &&
              p.isActive === args.where.isActive &&
              p.id !== args.where.id?.not,
          );
          return Promise.resolve(clash ? full(clash) : null);
        },
      ),
    },
    $transaction: vi.fn((work: (t: typeof tx) => Promise<unknown>) => work(tx)),
  } as unknown as PrismaService;
  const audit = { record: vi.fn(() => Promise.resolve()) } as unknown as AuditService;
  const media = { resolve: vi.fn(() => Promise.resolve(null)) } as unknown as MediaService;
  return { service: new AdminSquadService(prisma, audit, media), players };
}

function input(slug: string, squadNumber: number, isActive = true): UpsertPlayerInput {
  return {
    slug,
    position: 'midfielder',
    squadNumber,
    isActive,
    translations: [{ locale: 'ar', fullName: `لاعب ${slug}`, shortName: slug }],
  };
}

async function refusal(work: Promise<unknown>): Promise<AppError> {
  const error = await work.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(AppError);
  return error as AppError;
}

describe('AdminSquadService.update and a shirt the club website gives two players', () => {
  // As the website's squad is: two active players in 16, and one who left in 18.
  const squad = (): Row[] => [
    { id: 'subhi', slug: 'subhi-abu-yunes', squadNumber: 16, isActive: true, version: 3 },
    { id: 'loai', slug: 'loai-helf', squadNumber: 16, isActive: true, version: 2 },
    { id: 'carlitos', slug: 'carlitos', squadNumber: 18, isActive: false, version: 1 },
    { id: 'ninth', slug: 'ninth', squadNumber: 9, isActive: true, version: 1 },
  ];

  it('saves either player in 16 as long as the number is left as it is', async () => {
    const { service, players } = harness(squad());
    await service.update('subhi', 3, input('subhi-abu-yunes', 16), 'editor');
    await service.update('loai', 2, input('loai-helf', 16), 'editor');
    expect(players.get('subhi')).toMatchObject({ squadNumber: 16, version: 4 });
    expect(players.get('loai')).toMatchObject({ squadNumber: 16, version: 3 });
  });

  it('still refuses to give a player a number another active player wears', async () => {
    const { service, players } = harness(squad());
    const error = await refusal(service.update('ninth', 1, input('ninth', 16), 'editor'));
    expect(error.code).toBe(ErrorCode.CONFLICT);
    expect(error.message).toMatch(/16/);
    expect(players.get('ninth')).toMatchObject({ squadNumber: 9, version: 1 });
  });

  it('refuses to bring a player back into the squad in a shirt someone active now wears', async () => {
    const { service, players } = harness([
      ...squad(),
      { id: 'returning', slug: 'returning', squadNumber: 9, isActive: false, version: 5 },
    ]);
    const error = await refusal(
      service.update('returning', 5, input('returning', 9), 'editor'),
    );
    expect(error.code).toBe(ErrorCode.CONFLICT);
    expect(players.get('returning')).toMatchObject({ isActive: false, version: 5 });

    // Their old shirt, now free, they may come back in.
    await service.update('carlitos', 1, input('carlitos', 18), 'editor');
    expect(players.get('carlitos')).toMatchObject({
      isActive: true,
      squadNumber: 18,
      version: 2,
    });
  });
});
