import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Prisma } from '@prisma/client';

import { loadEnv } from '@/config/env';
import type { PrismaService } from '@/shared/database/prisma.service';
import { ClubSitePass, TAKE_PASS_TIMEOUT_MS } from '@/test/club-site-pass';
import { closeDatabase, prisma } from '@/test/integration-setup';
import type { MediaService } from '../../media/media.service';
import type { StorageService } from '../../media/storage.service';
import { SquadService } from '../squad.service';
import type { ClubSiteDatabase } from './club-site-database';
import { ClubSiteImportService } from './club-site-import.service';
import { SITE_FIRST_TEAM } from './club-site.mapping';
import { ClubSiteSource } from './club-site.source';

/**
 * The squad import against a real PostgreSQL: the website's side is a schema of its own holding
 * the website's tables, by the website's names and with the columns the feed reads, and the
 * import writes this API's players as it does in production.
 *
 * A development database may hold the club's real squad: the real website's players, read by a
 * running API, and players the club's staff entered. They are not the fixture's, and every
 * import below would take them off the squad, so they are parked as inactive and put back
 * exactly as they were. A run killed before that leaves them out until the feed's next read.
 * For the same reason the test holds the feed's pass while it runs: an API reading the real
 * website into this database waits for it.
 */
const SITE = 'club_site_players_fixture';
const CLUB_EXT = loadEnv().CLUB_SITE_TEAM_ID;
const SEASON = SITE_FIRST_TEAM.season;

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const PLAYER = {
  keeper: id(0xd001),
  adopted: id(0xd002),
  sameNumber: id(0xd003),
  sixteenMid: id(0xd004),
  sixteenFwd: id(0xd005),
  other: id(0xd006),
  hidden: id(0xd007),
  lastSeason: id(0xd008),
  elsewhere: id(0xd009),
  draft: id(0xd00a),
  sixteenFirst: id(0xd00b),
  noNumber: id(0xd00c),
};
const EXCLUDED = SITE_FIRST_TEAM.excludedPlayerIds[0]!;
const fixtureIds = [...Object.values(PLAYER), EXCLUDED];
const TEAM = { club: id(0xe001), other: id(0xe002) };
const SEASON_ROW = { now: id(0xe101), before: id(0xe102) };
const MATCH = { one: id(0xe201), two: id(0xe202), lastSeason: id(0xe203) };
const MEDIA = { keeper: id(0xe301), shared: id(0xe302), replaced: id(0xe303) };
/** Players of ours, entered here before the website's squad was read. */
const OURS = { qasimov: 'it-fadi-qasimov', plonimsky: 'it-ofer-plonimsky' };
/**
 * The fixture players' country: a code ISO leaves to private use, so the names the import
 * stores for it are never a real country's.
 */
const COUNTRY = 'ZZ';
/** A photo an editor uploaded here. */
const UPLOAD = { id: id(0xe601), key: 'media/it-club-site-players/editor-upload' };
/** A product of the club's shop, pictured with a copy of a player's photo. */
const PRODUCT = { id: id(0xe701), slug: 'it-club-site-players-product' };

const photoUrl = (file: string) => `https://media-1.sakhninfc.com/media/image/it/${file}.png`;
const resized = (url: string) =>
  `https://sakhninfc.com/_next/image?url=${encodeURIComponent(url)}&w=384&q=75`;
const copyKey = (url: string) =>
  `media/club-site/${createHash('sha256').update(url).digest('hex').slice(0, 32)}`;
const PHOTO_FILES = ['keeper', 'shared', 'replaced'];

/** The website's database, as the feed reaches it: read-only, inside the fixture schema. */
const site = {
  read: <T>(work: (db: Prisma.TransactionClient) => Promise<T>) =>
    prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('SET TRANSACTION READ ONLY');
      await tx.$executeRawUnsafe(`SET LOCAL search_path TO ${SITE}`);
      return work(tx);
    }),
} as unknown as ClubSiteDatabase;

const importer = new ClubSiteImportService(
  prisma as unknown as PrismaService,
  site,
  new ClubSiteSource(),
);

const pass = new ClubSitePass('club-site-players-spec');

/** The club's active players already in a development database: put back after. */
let parked: { id: string; version: number; updatedAt: Date }[] = [];

async function sitePlayer(
  playerId: string,
  values: {
    name: Record<string, string> | null;
    role?: string | null;
    position?: string | null;
    shirtNumber?: number | null;
    status?: string;
    team?: string;
    seasons?: string[];
    mediaId?: string | null;
    numericId?: number;
  },
): Promise<void> {
  await prisma.$executeRawUnsafe(
    `INSERT INTO ${SITE}."Player" (id, name, biography, role, "positionPrimary", "shirtNumber",
       "dateOfBirth", "heightCm", "nationalityCountryId", "profileImageUrl",
       "profileImageMediaId", status, visibility, "currentTeamId")
     VALUES ($1::uuid, $2::jsonb, NULL, $3, $4, $5, NULL, NULL, NULL, NULL, $6::uuid, $7,
       'PUBLIC', $8::uuid)`,
    playerId,
    JSON.stringify(values.name),
    values.role === undefined ? 'MF' : values.role,
    values.position === undefined ? 'CM' : values.position,
    values.shirtNumber === undefined ? null : values.shirtNumber,
    values.mediaId ?? null,
    values.status ?? 'PUBLISHED',
    values.team ?? TEAM.club,
  );
  await prisma.$executeRawUnsafe(
    `INSERT INTO ${SITE}."PlayerSyncMeta" (id, "playerId", provider, "externalId",
       "lastExternal", "createdAt")
     VALUES (gen_random_uuid(), $1::uuid, 'BAMBOO', $2, $3::jsonb, now())`,
    playerId,
    String(values.numericId ?? 0),
    JSON.stringify({ verifiedRosterSeasons: values.seasons ?? [SEASON] }),
  );
}

async function statsRow(values: {
  match: string;
  player?: string | null;
  numericId?: number | null;
  team?: string;
  minutes: number | null;
  goals?: number | null;
  assists?: number | null;
  updatedAt?: string;
}): Promise<void> {
  await prisma.$executeRawUnsafe(
    `INSERT INTO ${SITE}."MatchPlayerStats" (id, "matchId", "teamId", "playerId",
       "sourcePlayerNumericId", "minutesPlayed", "sourceUpdatedAt", goals, assists)
     VALUES (gen_random_uuid(), $1::uuid, $2::uuid, $3::uuid, $4, $5, $6::timestamp, $7, $8)`,
    values.match,
    values.team ?? TEAM.club,
    values.player ?? null,
    values.numericId ?? null,
    values.minutes,
    values.updatedAt ?? '2026-12-01 12:00:00',
    values.goals ?? null,
    values.assists ?? null,
  );
}

async function player(clubSiteId: string) {
  return prisma.player.findUnique({
    where: { clubSiteId },
    include: { translations: { orderBy: { locale: 'asc' } } },
  });
}

async function ours(slug: string) {
  return prisma.player.findUnique({
    where: { slug },
    include: { translations: { orderBy: { locale: 'asc' } } },
  });
}

async function cleanUp(): Promise<void> {
  const photoIds = (
    await prisma.player.findMany({
      where: {
        OR: [{ clubSiteId: { in: fixtureIds } }, { slug: { in: Object.values(OURS) } }],
      },
      select: { photoAssetId: true },
    })
  ).flatMap((p) => (p.photoAssetId ? [p.photoAssetId] : []));
  await prisma.player.deleteMany({
    where: { OR: [{ clubSiteId: { in: fixtureIds } }, { slug: { in: Object.values(OURS) } }] },
  });
  await prisma.product.deleteMany({ where: { id: PRODUCT.id } });
  const keys = PHOTO_FILES.flatMap((f) => [photoUrl(f), resized(photoUrl(f))]).map(copyKey);
  await prisma.mediaAsset.deleteMany({
    where: { OR: [{ id: { in: [...photoIds, UPLOAD.id] } }, { storageKey: { in: keys } }] },
  });
  await prisma.country.deleteMany({ where: { code: COUNTRY } });
  await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS ${SITE} CASCADE`);
}

beforeAll(async () => {
  await pass.take();
  await cleanUp();
  const club = await prisma.team.findFirst({ where: { isClub: true }, select: { id: true } });
  if (!club) throw new Error('No club team seeded — run the seed first');

  // Parked without a new version, so putting them back is exact.
  parked = await prisma.player.findMany({
    where: { isActive: true, OR: [{ clubSiteId: { not: null } }, { teamId: club.id }] },
    select: { id: true, version: true, updatedAt: true },
  });
  await prisma.player.updateMany({
    where: { id: { in: parked.map((p) => p.id) } },
    data: { isActive: false },
  });

  await prisma.$executeRawUnsafe(`CREATE SCHEMA ${SITE}`);
  for (const ddl of [
    `CREATE TABLE ${SITE}."Server" (id uuid PRIMARY KEY, endpoint text)`,
    `CREATE TABLE ${SITE}."Media" (id uuid PRIMARY KEY, url text, filename text, "serverId" uuid)`,
    `CREATE TABLE ${SITE}."Team" (id uuid PRIMARY KEY, "externalNumericId" int)`,
    `CREATE TABLE ${SITE}."Country" (id uuid PRIMARY KEY, "alpha2Code" varchar(2), name jsonb)`,
    `CREATE TABLE ${SITE}."Season" (id uuid PRIMARY KEY, code text)`,
    `CREATE TABLE ${SITE}."Match" (id uuid PRIMARY KEY, "seasonId" uuid)`,
    `CREATE TABLE ${SITE}."SystemSetting" (id uuid PRIMARY KEY, key text UNIQUE, value text)`,
    `CREATE TABLE ${SITE}."Player" (
       id uuid PRIMARY KEY, name jsonb, biography jsonb, role text, "positionPrimary" text,
       "shirtNumber" int, "dateOfBirth" timestamp, "heightCm" int, "nationalityCountryId" uuid,
       "profileImageUrl" text, "profileImageMediaId" uuid, status text, visibility text,
       "currentTeamId" uuid)`,
    `CREATE TABLE ${SITE}."PlayerSyncMeta" (
       id uuid PRIMARY KEY, "playerId" uuid, provider text, "externalId" text,
       "lastExternal" jsonb, "createdAt" timestamp)`,
    `CREATE TABLE ${SITE}."MatchPlayerStats" (
       id uuid PRIMARY KEY, "matchId" uuid, "teamId" uuid, "playerId" uuid,
       "sourcePlayerNumericId" int, "minutesPlayed" int, "sourceUpdatedAt" timestamp,
       goals int, assists int)`,
  ]) {
    await prisma.$executeRawUnsafe(ddl);
  }
  await prisma.$executeRawUnsafe(
    `INSERT INTO ${SITE}."Team" VALUES ('${TEAM.club}', ${CLUB_EXT}), ('${TEAM.other}', 999999)`,
  );
  await prisma.$executeRawUnsafe(
    `INSERT INTO ${SITE}."Season" VALUES ('${SEASON_ROW.now}', '${SEASON}'),
       ('${SEASON_ROW.before}', '00/01')`,
  );
  await prisma.$executeRawUnsafe(
    `INSERT INTO ${SITE}."Match" VALUES ('${MATCH.one}', '${SEASON_ROW.now}'),
       ('${MATCH.two}', '${SEASON_ROW.now}'), ('${MATCH.lastSeason}', '${SEASON_ROW.before}')`,
  );
  await prisma.$executeRawUnsafe(
    `INSERT INTO ${SITE}."Server" VALUES ('${id(0xe401)}', 'https://media-1.sakhninfc.com')`,
  );
  for (const [mediaId, file] of [
    [MEDIA.keeper, 'keeper'],
    [MEDIA.shared, 'shared'],
    [MEDIA.replaced, 'replaced'],
  ] as const) {
    await prisma.$executeRawUnsafe(
      `INSERT INTO ${SITE}."Media" VALUES ($1::uuid, '/media/image/it', $2, '${id(0xe401)}')`,
      mediaId,
      `${file}.png`,
    );
  }
  // Named in Arabic and English, as the website names most countries: no Hebrew.
  await prisma.$executeRawUnsafe(
    `INSERT INTO ${SITE}."Country" VALUES ('${id(0xe501)}', '${COUNTRY}',
       '{"ara":"زدلاند","eng":"Zedland"}')`,
  );

  await sitePlayer(PLAYER.keeper, {
    name: { ara: 'زينو كويلفيذر', heb: 'זנו קוילפת׳ר', eng: 'Zeno Quillfeather' },
    role: 'GK',
    position: 'GK',
    shirtNumber: 1,
    mediaId: MEDIA.keeper,
    numericId: 4242,
  });
  await prisma.$executeRawUnsafe(
    `UPDATE ${SITE}."Player" SET "dateOfBirth" = '2000-01-02 00:00:00', "heightCm" = 190,
       "nationalityCountryId" = '${id(0xe501)}',
       biography = '{"eng":"<p>Joined in <strong>2024</strong>.</p>","heb":""}'
     WHERE id = '${PLAYER.keeper}'`,
  );
  // Spelled differently from ours, and in another shirt: matched by name.
  await sitePlayer(PLAYER.adopted, {
    name: { ara: 'فادي قاسموف', heb: 'פאדי קסימוב', eng: 'Fady Kassimov' },
    role: 'DF',
    position: 'CB',
    shirtNumber: 87,
    mediaId: MEDIA.shared,
  });
  // In the shirt one of ours wears, but somebody else.
  await sitePlayer(PLAYER.sameNumber, {
    name: { eng: 'Xavier Wombleton' },
    role: 'FW',
    position: 'ST',
    shirtNumber: 44,
  });
  // Three players in one shirt, two of them in midfield, and one with none.
  await sitePlayer(PLAYER.sixteenMid, {
    name: { eng: 'Quentin Brabazon' },
    shirtNumber: 16,
  });
  await sitePlayer(PLAYER.sixteenFwd, {
    name: { eng: 'Ulrich Zandvoort' },
    role: 'FW',
    position: 'ST',
    shirtNumber: 16,
  });
  await sitePlayer(PLAYER.sixteenFirst, {
    name: { eng: 'Bertram Ashcombe' },
    shirtNumber: 16,
  });
  await sitePlayer(PLAYER.noNumber, { name: { eng: 'Aldous Fenwright' } });
  // What the website's Players page does not show, or the app has no group for.
  await sitePlayer(PLAYER.other, { name: { eng: 'Otto Nobody' }, role: null, position: null });
  await sitePlayer(PLAYER.hidden, { name: { eng: 'Hugo Hidden' } });
  await prisma.$executeRawUnsafe(
    `INSERT INTO ${SITE}."SystemSetting" VALUES (gen_random_uuid(),
       'player-list-hidden:${PLAYER.hidden}', 'true')`,
  );
  await sitePlayer(PLAYER.lastSeason, { name: { eng: 'Lars Lastyear' }, seasons: ['00/01'] });
  await sitePlayer(PLAYER.elsewhere, { name: { eng: 'Elmo Elsewhere' }, team: TEAM.other });
  await sitePlayer(PLAYER.draft, { name: { eng: 'Dirk Draft' }, status: 'DRAFT' });
  await sitePlayer(EXCLUDED, { name: { eng: 'Ezra Excluded' } });

  // The keeper's season: one match recorded twice (under the website's id and the data feed's
  // number), one on the bench, one from another season and one for another team.
  await statsRow({ match: MATCH.one, player: PLAYER.keeper, minutes: 0, goals: 0 });
  await statsRow({ match: MATCH.one, numericId: 4242, minutes: 90, goals: 1, assists: 0 });
  await statsRow({ match: MATCH.two, player: PLAYER.keeper, minutes: null, assists: 1 });
  await statsRow({ match: MATCH.lastSeason, player: PLAYER.keeper, minutes: 90, goals: 5 });
  await statsRow({
    match: MATCH.two,
    player: PLAYER.keeper,
    team: TEAM.other,
    minutes: 90,
    goals: 7,
  });

  // Ours, entered here before: one the website lists under another spelling, one it doesn't.
  await prisma.player.create({
    data: {
      id: randomUUID(),
      slug: OURS.qasimov,
      teamId: club.id,
      squadNumber: 5,
      position: 'defender',
      nationality: 'IL',
      heightCm: 181,
      appearances: 30,
      goals: 3,
      translations: {
        create: [
          { locale: 'ar', fullName: 'فادي قاسموف', shortName: 'فادي' },
          { locale: 'en', fullName: 'Fadi Qasimov', shortName: 'Qasimov', biography: 'Ours.' },
        ],
      },
    },
  });
  await prisma.player.create({
    data: {
      id: randomUUID(),
      slug: OURS.plonimsky,
      teamId: club.id,
      squadNumber: 44,
      position: 'defender',
      translations: {
        create: { locale: 'en', fullName: 'Ofer Plonimsky', shortName: 'Plonimsky' },
      },
    },
  });
}, TAKE_PASS_TIMEOUT_MS);

beforeEach(() => pass.renew());

afterAll(async () => {
  vi.unstubAllGlobals();
  try {
    if (!pass.held) return;
    await cleanUp();
    for (const p of parked) {
      await prisma.player.update({
        where: { id: p.id },
        data: { isActive: true, version: p.version, updatedAt: p.updatedAt },
      });
    }
  } finally {
    await pass.release();
    await closeDatabase();
  }
});

describe('ClubSiteImportService.syncPlayers', () => {
  it("stores the website's first team, as its Players page lists it", async () => {
    const summary = await importer.syncPlayers();
    // Deactivated: ours that the website does not list (below).
    expect(summary).toMatchObject({ created: 6, updated: 1, deactivated: 1, skipped: 1 });

    const keeper = await player(PLAYER.keeper);
    expect(keeper).toMatchObject({
      slug: 'zeno-quillfeather',
      isActive: true,
      position: 'goalkeeper',
      detailedPosition: 'GK',
      squadNumber: 1,
      dateOfBirth: new Date('2000-01-02T00:00:00Z'),
      heightCm: 190,
      nationality: COUNTRY,
    });
    // The country's names as the website writes them, which the player's page shows.
    expect(await prisma.country.findUnique({ where: { code: COUNTRY } })).toMatchObject({
      nameAr: 'زدلاند',
      nameHe: null,
      nameEn: 'Zedland',
    });
    expect(
      keeper!.translations.map((t) => [t.locale, t.fullName, t.shortName, t.biography]),
    ).toEqual([
      ['ar', 'زينو كويلفيذر', 'كويلفيذر', null],
      ['en', 'Zeno Quillfeather', 'Quillfeather', 'Joined in 2024.'],
      ['he', 'זנו קוילפת׳ר', 'קוילפת׳ר', null],
    ]);

    for (const missing of [
      PLAYER.other,
      PLAYER.hidden,
      PLAYER.lastSeason,
      PLAYER.elsewhere,
      PLAYER.draft,
      EXCLUDED,
    ]) {
      expect(await player(missing)).toBeNull();
    }
  });

  it("counts the season's appearances, goals and assists as the website's player page does", async () => {
    // One row per match, the one with the most minutes; a match on the bench is an appearance;
    // other seasons and other teams are not counted.
    expect(await player(PLAYER.keeper)).toMatchObject({
      appearances: 2,
      goals: 1,
      assists: 1,
    });
    expect(await player(PLAYER.sixteenMid)).toMatchObject({
      appearances: 0,
      goals: 0,
      assists: 0,
    });
  });

  it('takes over a player of ours whose name agrees, never one in the same shirt alone', async () => {
    const adopted = await ours(OURS.qasimov);
    expect(adopted).toMatchObject({
      clubSiteId: PLAYER.adopted,
      slug: OURS.qasimov, // links to the player keep working
      squadNumber: 87,
      detailedPosition: 'CB',
      // From now on the website is the source of truth: what it does not have, they do not.
      nationality: null,
      heightCm: null,
      // The season as the website counts it.
      appearances: 0,
      goals: 0,
      version: 2,
    });
    expect(
      adopted!.translations.map((t) => [t.locale, t.fullName, t.shortName, t.biography]),
    ).toEqual([
      // The short name the club chose still belongs to the name: kept.
      ['ar', 'فادي قاسموف', 'فادي', null],
      ['en', 'Fady Kassimov', 'Kassimov', null],
      ['he', 'פאדי קסימוב', 'קסימוב', null],
    ]);

    // Ours in the same shirt is somebody else: not taken over, and, as a player the website
    // does not list, off the squad.
    const decoy = await ours(OURS.plonimsky);
    expect(decoy).toMatchObject({
      clubSiteId: null,
      isActive: false,
      squadNumber: 44,
      version: 2,
    });
    expect(await player(PLAYER.sameNumber)).toMatchObject({ squadNumber: 44, isActive: true });
  });

  it('lists every player in a shared shirt, ordered as on the website', async () => {
    const squad = await new SquadService(
      prisma as unknown as PrismaService,
      {
        resolve: () => Promise.resolve(null),
      } as unknown as MediaService,
    ).squad('en');
    const fixture = new Set([
      'bertram-ashcombe',
      'quentin-brabazon',
      'aldous-fenwright',
      'ulrich-zandvoort',
    ]);
    const order = (position: string) =>
      squad.positions
        .find((g) => g.position === position)!
        .players.filter((p) => fixture.has(p.slug))
        .map((p) => [p.squadNumber, p.slug]);
    // By number, then by name; no number last.
    expect(order('midfielder')).toEqual([
      [16, 'bertram-ashcombe'],
      [16, 'quentin-brabazon'],
      [null, 'aldous-fenwright'],
    ]);
    expect(order('forward')).toEqual([[16, 'ulrich-zandvoort']]);
  });

  it('changes nothing when nothing changed', async () => {
    expect(await importer.syncPlayers()).toMatchObject({
      created: 0,
      updated: 0,
      deactivated: 0,
    });
  });

  it("follows the website's corrections, and keeps the player's slug and a new version", async () => {
    const before = await player(PLAYER.keeper);
    await prisma.$executeRawUnsafe(
      `UPDATE ${SITE}."Player" SET "shirtNumber" = 12,
         name = '{"eng":"Zeno Quillfeather-Smith","heb":"זנו קוילפת׳ר"}'
       WHERE id = '${PLAYER.keeper}'`,
    );

    expect(await importer.syncPlayers()).toMatchObject({ updated: 1 });
    const after = await player(PLAYER.keeper);
    expect(after).toMatchObject({
      slug: 'zeno-quillfeather',
      squadNumber: 12,
      version: before!.version + 1,
    });
    expect(after!.translations.find((t) => t.locale === 'en')!.fullName).toBe(
      'Zeno Quillfeather-Smith',
    );
    // A language the website no longer has is kept.
    expect(after!.translations.map((t) => t.locale)).toEqual(['ar', 'en', 'he']);
  });

  it('clears what the website no longer has, since it is the source of truth', async () => {
    const before = await player(PLAYER.keeper);
    await prisma.$executeRawUnsafe(
      `UPDATE ${SITE}."Player" SET "shirtNumber" = NULL, "dateOfBirth" = NULL, "heightCm" = NULL,
         "nationalityCountryId" = NULL, "positionPrimary" = NULL, biography = NULL
       WHERE id = '${PLAYER.keeper}'`,
    );

    expect(await importer.syncPlayers()).toMatchObject({ updated: 1 });
    const after = await player(PLAYER.keeper);
    expect(after).toMatchObject({
      squadNumber: null,
      dateOfBirth: null,
      heightCm: null,
      nationality: null,
      // The group from the role, as the website files them; no detailed position to show.
      position: 'goalkeeper',
      detailedPosition: null,
      version: before!.version + 1,
    });
    expect(after!.translations.map((t) => t.biography)).toEqual([null, null, null]);
  });

  it("never writes over an editor's save made while the website is read", async () => {
    await prisma.$executeRawUnsafe(
      `UPDATE ${SITE}."Player" SET "heightCm" = 191 WHERE id = '${PLAYER.keeper}'`,
    );
    const before = await player(PLAYER.keeper);

    // An editor saves the keeper in this API's admin after the pass read them, before it
    // writes them.
    type Row = { id: string; clubSiteId: string | null };
    const internals = importer as unknown as {
      updateSquadPlayer: (row: Row, ...rest: unknown[]) => Promise<unknown>;
    };
    const write = internals.updateSquadPlayer.bind(importer);
    const editing = vi
      .spyOn(internals, 'updateSquadPlayer')
      .mockImplementation(async (row: Row, ...rest: unknown[]) => {
        if (row.clubSiteId === PLAYER.keeper) {
          await prisma.player.update({
            where: { id: row.id },
            data: { heightCm: 200, version: { increment: 1 } },
          });
        }
        return write(row, ...rest);
      });
    try {
      expect(await importer.syncPlayers()).toMatchObject({ updated: 0 });
    } finally {
      editing.mockRestore();
    }
    expect(await player(PLAYER.keeper)).toMatchObject({
      heightCm: 200,
      version: before!.version + 1,
    });

    // The next pass brings them back in line with the website.
    expect(await importer.syncPlayers()).toMatchObject({ updated: 1 });
    expect(await player(PLAYER.keeper)).toMatchObject({
      heightCm: 191,
      version: before!.version + 2,
    });
  });

  it('takes a player the website stops listing off the squad, and back when it lists them again', async () => {
    await prisma.$executeRawUnsafe(
      `INSERT INTO ${SITE}."SystemSetting" VALUES (gen_random_uuid(),
         'player-list-hidden:${PLAYER.sixteenFwd}', 'true')`,
    );
    expect(await importer.syncPlayers()).toMatchObject({ deactivated: 1, updated: 0 });
    const gone = await player(PLAYER.sixteenFwd);
    expect(gone).toMatchObject({ isActive: false, version: 2 });

    await prisma.$executeRawUnsafe(
      `DELETE FROM ${SITE}."SystemSetting" WHERE key = 'player-list-hidden:${PLAYER.sixteenFwd}'`,
    );
    expect(await importer.syncPlayers()).toMatchObject({ deactivated: 0, updated: 1 });
    expect(await player(PLAYER.sixteenFwd)).toMatchObject({ isActive: true, version: 3 });
    // Ours, never the website's, left the squad with the first read and stays out.
    expect(await ours(OURS.plonimsky)).toMatchObject({ isActive: false, version: 2 });
  });

  it('changes nothing when the website lists nobody', async () => {
    await prisma.$executeRawUnsafe(`UPDATE ${SITE}."Player" SET visibility = 'PRIVATE'`);
    expect(await importer.syncPlayers()).toEqual({
      created: 0,
      updated: 0,
      deactivated: 0,
      photos: 0,
      skipped: 0,
    });
    expect(await player(PLAYER.keeper)).toMatchObject({ isActive: true });
    await prisma.$executeRawUnsafe(`UPDATE ${SITE}."Player" SET visibility = 'PUBLIC'`);
  });

  it("copies the photos, over an editor's upload, and keeps a copy another player shows", async () => {
    const stored = new Map<string, Buffer>();
    const storage = {
      putObject: (key: string, body: Buffer) => {
        stored.set(key, body);
        return Promise.resolve();
      },
      delete: (key: string) => Promise.resolve(stored.delete(key)),
    } as unknown as StorageService;
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const fetched: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        fetched.push(url);
        return Promise.resolve(new Response(png, { status: 200 }));
      }),
    );
    const withStorage = new ClubSiteImportService(
      prisma as unknown as PrismaService,
      site,
      new ClubSiteSource(),
      undefined,
      storage,
    );

    // An editor had uploaded a photo of the adopted player here.
    await prisma.mediaAsset.create({
      data: {
        id: UPLOAD.id,
        storageKey: UPLOAD.key,
        status: 'ready',
        declaredMimeType: 'image/jpeg',
      },
    });
    await prisma.player.update({
      where: { slug: OURS.qasimov },
      data: { photoAssetId: UPLOAD.id },
    });

    // The keeper and the adopted player show the same photo: one copy, through the resizer.
    await prisma.$executeRawUnsafe(
      `UPDATE ${SITE}."Player" SET "profileImageMediaId" = '${MEDIA.shared}'
       WHERE id = '${PLAYER.keeper}'`,
    );
    expect(await withStorage.syncPlayers()).toMatchObject({ photos: 2 });
    expect(fetched).toEqual([resized(photoUrl('shared'))]);
    const sharedCopy = await prisma.mediaAsset.findUnique({
      where: { storageKey: copyKey(resized(photoUrl('shared'))) },
    });
    expect(sharedCopy).toMatchObject({ status: 'ready', detectedMimeType: 'image/png' });
    const keeper = await player(PLAYER.keeper);
    expect(keeper!.photoAssetId).toBe(sharedCopy!.id);
    // The website's photo wins; the editor's upload is left where it was.
    expect((await ours(OURS.qasimov))!.photoAssetId).toBe(sharedCopy!.id);
    expect(await prisma.mediaAsset.findUnique({ where: { id: UPLOAD.id } })).not.toBeNull();

    // The keeper's photo changes: the old copy stays, the adopted player still shows it.
    await prisma.$executeRawUnsafe(
      `UPDATE ${SITE}."Player" SET "profileImageMediaId" = '${MEDIA.replaced}'
       WHERE id = '${PLAYER.keeper}'`,
    );
    expect(await withStorage.syncPlayers()).toMatchObject({ photos: 1 });
    const after = await player(PLAYER.keeper);
    expect(after!.photoAssetId).not.toBe(sharedCopy!.id);
    expect(after!.version).toBe(keeper!.version + 1);
    expect(
      await prisma.mediaAsset.findUnique({ where: { id: sharedCopy!.id } }),
    ).not.toBeNull();
    expect(stored.has(sharedCopy!.storageKey)).toBe(true);

    // And when nobody shows it any more, it goes.
    await prisma.$executeRawUnsafe(
      `UPDATE ${SITE}."Player" SET "profileImageMediaId" = '${MEDIA.replaced}'
       WHERE id = '${PLAYER.adopted}'`,
    );
    expect(await withStorage.syncPlayers()).toMatchObject({ photos: 1 });
    expect(await prisma.mediaAsset.findUnique({ where: { id: sharedCopy!.id } })).toBeNull();
    expect(stored.has(sharedCopy!.storageKey)).toBe(false);

    // A player the website shows no photo of any more loses its copy, which goes once nobody
    // shows it. A photo an editor uploaded here, of a player the website shows none of, stays.
    await prisma.player.update({
      where: { clubSiteId: PLAYER.sameNumber },
      data: { photoAssetId: UPLOAD.id },
    });
    const replacedCopy = after!.photoAssetId!;
    await prisma.$executeRawUnsafe(
      `UPDATE ${SITE}."Player" SET "profileImageMediaId" = NULL WHERE id = '${PLAYER.keeper}'`,
    );
    expect(await withStorage.syncPlayers()).toMatchObject({ photos: 1 });
    expect((await player(PLAYER.keeper))!.photoAssetId).toBeNull();
    // The adopted player still shows it.
    expect(await prisma.mediaAsset.findUnique({ where: { id: replacedCopy } })).not.toBeNull();

    // So does a product of the shop, which any ready picture can show: when no player shows
    // it any more, the copy stays for the product.
    await prisma.product.create({
      data: { ...PRODUCT, fromPriceMinor: 100, imageAssetId: replacedCopy },
    });
    await prisma.$executeRawUnsafe(
      `UPDATE ${SITE}."Player" SET "profileImageMediaId" = NULL WHERE id = '${PLAYER.adopted}'`,
    );
    expect(await withStorage.syncPlayers()).toMatchObject({ photos: 1 });
    expect((await ours(OURS.qasimov))!.photoAssetId).toBeNull();
    const kept = await prisma.mediaAsset.findUnique({ where: { id: replacedCopy } });
    expect(kept).not.toBeNull();
    expect(stored.has(kept!.storageKey)).toBe(true);
    expect((await player(PLAYER.sameNumber))!.photoAssetId).toBe(UPLOAD.id);
  });
});
