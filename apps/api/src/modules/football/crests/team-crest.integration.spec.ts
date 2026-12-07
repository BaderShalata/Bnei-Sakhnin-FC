import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import type { PrismaService } from '@/shared/database/prisma.service';
import { StorageService } from '../../media/storage.service';
import type { ApiStandingsLeague } from '../feed/api-football.types';
import { FeedImportService } from '../feed/feed-import.service';
import { crestStorageKey, hostedCrestVersion } from './crest';
import { TeamCrestService } from './team-crest.service';

/**
 * Crests end to end against real storage: the importer hosts the provider's logos instead of
 * storing their URLs, rows written before that are moved over, and the copy comes back out of
 * the bucket for the endpoint.
 *
 * The provider's image host is stubbed (fetch); storage and Postgres are real. Run it on a
 * throwaway database: hostPending looks at every team still carrying a provider URL.
 */

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
/** A distinct image per URL: bytes after IEND are ignored by decoders, not by the hash. */
const imageFor = (url: string) => Buffer.concat([PNG, Buffer.from(url)]);

const CLUB = 4481;
const LEAGUE = 990_200_001;
const P = {
  fresh: { id: 990_200_011, name: 'Crest New FC' },
  adopted: { id: 990_200_012, name: 'Crest Adopted FC' },
  legacy: { id: 990_200_013, name: 'Crest Legacy FC' },
  evil: { id: 990_200_014, name: 'Crest Evil FC' },
};
const logo = (id: number) => `https://media.api-sports.io/football/teams/${id}.png`;
const ref = (id: number) => `api-football:${id}`;

const storage = new StorageService();
const crests = new TeamCrestService(prisma as unknown as PrismaService, storage);
const importer = new FeedImportService(prisma as unknown as PrismaService, crests);
/** The URL a fetch was called with, whichever form it was given in. */
const urlOf = (input: string | URL | Request): string =>
  typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
const fetchMock = vi.fn((input: string | URL | Request, init?: RequestInit) => {
  void init;
  const url = urlOf(input);
  return Promise.resolve(
    url.startsWith('https://media.api-sports.io/')
      ? new Response(imageFor(url), { headers: { 'content-type': 'image/png' } })
      : new Response('nope', { status: 404 }),
  );
});

const stamp = Date.now();
let club: { id: string; externalRef: string | null; crestUrl: string | null };
let competitionId: string;
const ours: string[] = [];

async function team(data: {
  slug: string;
  name: string;
  crestUrl?: string | null;
  externalRef?: string;
}): Promise<string> {
  const id = randomUUID();
  await prisma.team.create({
    data: {
      id,
      slug: data.slug,
      crestUrl: data.crestUrl ?? null,
      externalRef: data.externalRef ?? null,
      translations: { create: { locale: 'en', name: data.name, shortName: data.name } },
    },
  });
  ours.push(id);
  return id;
}

const crestOf = async (externalRef: string) =>
  (await prisma.team.findUniqueOrThrow({ where: { externalRef }, select: { crestUrl: true } }))
    .crestUrl;

beforeAll(async () => {
  // The bucket, as the API makes it on boot; a fresh storage server has none.
  await storage.onModuleInit();
  vi.stubGlobal('fetch', fetchMock);
  const row = await prisma.team.findFirst({ where: { isClub: true } });
  if (!row) throw new Error('No club team seeded — run db:seed-football first');
  club = { id: row.id, externalRef: row.externalRef, crestUrl: row.crestUrl };

  // The table's own competition, already linked, so nothing seeded is adopted for it.
  competitionId = randomUUID();
  await prisma.competition.create({
    data: { id: competitionId, slug: `crest-table-${stamp}`, externalRef: ref(LEAGUE) },
  });

  // Matched by name, with a crest someone supplied.
  await team({
    slug: `crest-adopted-fc-${stamp}`,
    name: P.adopted.name,
    crestUrl: 'https://cdn.club.test/adopted.png',
  });
  // Linked earlier, by a version that stored the provider's URL.
  await team({
    slug: `crest-legacy-fc-${stamp}`,
    name: P.legacy.name,
    crestUrl: logo(P.legacy.id),
    externalRef: ref(P.legacy.id),
  });
});

afterAll(async () => {
  vi.unstubAllGlobals();
  const refs = Object.values(P).map((t) => ref(t.id));
  const rows = await prisma.team.findMany({
    where: { OR: [{ id: { in: ours } }, { externalRef: { in: refs } }] },
    select: { id: true, crestUrl: true },
  });
  for (const row of rows) {
    const version = hostedCrestVersion(row.id, row.crestUrl);
    if (version) await storage.delete(crestStorageKey(row.id, version));
  }
  await prisma.standingRow.deleteMany({ where: { season: { competitionId } } });
  await prisma.season.deleteMany({ where: { competitionId } });
  await prisma.competition.delete({ where: { id: competitionId } });
  await prisma.team.deleteMany({ where: { id: { in: rows.map((r) => r.id) } } });
  await prisma.team.update({
    where: { id: club.id },
    data: { externalRef: club.externalRef, crestUrl: club.crestUrl },
  });
  await closeDatabase();
});

describe('team crests (integration)', () => {
  it("hosts the provider's logos instead of storing their URLs, and touches no one else's crest", async () => {
    const row = (rank: number, t: { id: number; name: string; logo?: string }) => ({
      rank,
      team: t,
      points: 10 - rank,
      form: 'WDL',
      all: { played: 3, win: 1, draw: 1, lose: 1, goals: { for: 3, against: 3 } },
    });
    const payload: ApiStandingsLeague = {
      league: {
        id: LEAGUE,
        name: 'Crest League',
        season: 2033,
        standings: [
          [
            row(1, { id: CLUB, name: 'Bnei Sakhnin', logo: logo(CLUB) }),
            row(2, { ...P.fresh, logo: logo(P.fresh.id) }),
            row(3, { ...P.adopted, logo: logo(P.adopted.id) }),
            row(4, { ...P.legacy, logo: logo(P.legacy.id) }),
            row(5, { ...P.evil, logo: 'https://evil.test/crest.png' }),
          ],
        ],
      },
    };

    await importer.importStandings(payload, { clubTeamId: CLUB });

    const fresh = await prisma.team.findUniqueOrThrow({
      where: { externalRef: ref(P.fresh.id) },
    });
    expect(hostedCrestVersion(fresh.id, fresh.crestUrl)).toMatch(/^[0-9a-f]{12}$/);
    const legacy = await prisma.team.findUniqueOrThrow({
      where: { externalRef: ref(P.legacy.id) },
    });
    expect(hostedCrestVersion(legacy.id, legacy.crestUrl)).toMatch(/^[0-9a-f]{12}$/);

    expect(await crestOf(ref(P.adopted.id))).toBe('https://cdn.club.test/adopted.png');
    expect(await crestOf(ref(P.evil.id))).toBeNull();
    expect((await prisma.team.findUniqueOrThrow({ where: { id: club.id } })).crestUrl).toBe(
      club.crestUrl,
    );

    // Nothing anywhere points at the provider, and the only downloads were from its image
    // host, without the API key.
    expect(
      await prisma.team.count({ where: { crestUrl: { contains: 'api-sports.io' } } }),
    ).toBe(0);
    const calls = fetchMock.mock.calls.map(([url, init]) => ({
      url: urlOf(url),
      headers: new Headers(init?.headers),
    }));
    expect(calls.map((c) => c.url).sort()).toEqual(
      [logo(P.fresh.id), logo(P.legacy.id)].sort(),
    );
    expect(calls.every((c) => !c.headers.has('x-apisports-key'))).toBe(true);

    // The copy comes back out of real storage, byte for byte.
    await expect(crests.read(fresh.id)).resolves.toMatchObject({
      body: imageFor(logo(P.fresh.id)),
      contentType: 'image/png',
    });
  });

  it('moves rows still on a provider URL over to the hosted copy', async () => {
    const pending = await team({
      slug: `crest-pending-fc-${stamp}`,
      name: 'Crest Pending FC',
      crestUrl: 'https://media.api-sports.io/football/teams/990200015.png',
    });
    const offList = await team({
      slug: `crest-offlist-fc-${stamp}`,
      name: 'Crest Off-list FC',
      crestUrl: 'https://media-3.api-sports.io/football/teams/990200016.png',
    });

    const result = await crests.hostPending(Date.now() + 20_000);
    expect(result.hosted).toBeGreaterThanOrEqual(1);
    expect(result.cleared).toBeGreaterThanOrEqual(1);

    const moved = await prisma.team.findUniqueOrThrow({ where: { id: pending } });
    const version = hostedCrestVersion(pending, moved.crestUrl);
    expect(version).toMatch(/^[0-9a-f]{12}$/);
    await expect(storage.head(crestStorageKey(pending, version!))).resolves.toMatchObject({
      contentType: 'image/png',
    });
    expect(
      (await prisma.team.findUniqueOrThrow({ where: { id: offList } })).crestUrl,
    ).toBeNull();
  });
});
