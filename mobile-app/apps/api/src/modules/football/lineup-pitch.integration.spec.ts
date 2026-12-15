import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import type { PrismaService } from '@/shared/database/prisma.service';
import type { MediaService } from '../media/media.service';
import { StorageService } from '../media/storage.service';
import { hostedClubPhotoPath } from './club-site/club-site';
import type { ApiFootballClient } from './feed/api-football.client';
import type { ApiFixture, ApiPlayerProfile } from './feed/api-football.types';
import { FeedImportService } from './feed/feed-import.service';
import { FootballService } from './football.service';
import { MatchDetailService } from './match-detail.service';
import { playerPhotoStorageKey } from './player-photos/player-photo';
import { PlayerPhotoService } from './player-photos/player-photo.service';
import { PlayerProfileService } from './player-profiles/player-profile.service';

/**
 * The starting eleven on a pitch, end to end against Postgres and real storage: a lineup
 * imported from the feed keeps each starter's place and the formations; the players' photos
 * are copied into the club's storage (the provider's stand-in silhouette left out); their
 * nationalities come from their teams' season pages; and the match page gives every player a
 * place, a photo the club serves, a flag, and what they did — goals, cards, coming on or off.
 *
 * The provider's API and image host are stubbed; Postgres and storage are real. Run it on a
 * throwaway database: the photo and profile passes look at every lineup in it.
 */

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
/** A distinct image per player: bytes after IEND are ignored by decoders, not by the hash. */
const photoOf = (id: number) => Buffer.concat([PNG, Buffer.from(`player ${id}`)]);
/** The same bytes for two players: the provider's "no photo" silhouette, as far as we can tell. */
const SILHOUETTE = Buffer.concat([PNG, Buffer.from('silhouette')]);

const ref = (id: number) => `api-football:${id}`;
const FIXTURE = 990_300_001;
const HOME = 990_300_002;
const AWAY = 990_300_003;
const LEAGUE = 990_300_004;
// Home: a keeper who scores, a defender replaced at 17', the substitute who replaced him.
const A = 990_300_010;
const B = 990_300_011;
const C = 990_300_012;
// Listed on the home team's pages, never in a lineup.
const G = 990_300_013;
// Away: an own goal, a sending-off for two yellows, a substitute their pages do not list
// whose own profile has a country.
const D = 990_300_020;
const E = 990_300_021;
const F = 990_300_022;
const PLAYERS = [A, B, C, G, D, E, F];
// A former club player, in an opponent's lineup against the club.
const FORMER = 990_300_030;

const urlOf = (input: string | URL | Request): string =>
  typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
const fetchMock = vi.fn((input: string | URL | Request, init?: RequestInit) => {
  void init;
  const id = Number(/\/football\/players\/(\d+)\.png$/.exec(urlOf(input))?.[1] ?? 0);
  if (id === C) return Promise.resolve(new Response('Not found', { status: 404 }));
  const body = id === B || id === D ? SILHOUETTE : photoOf(id);
  return Promise.resolve(new Response(body, { headers: { 'content-type': 'image/png' } }));
});

const pages: Record<number, ApiPlayerProfile[]> = {
  [HOME]: [
    { player: { id: A, name: 'A. Keeper', nationality: 'Israel' } },
    { player: { id: B, name: 'B. Back', nationality: 'Ghana' } },
    { player: { id: C, name: 'C. Sub', nationality: 'England' } },
    { player: { id: G, name: 'G. Reserve', nationality: 'Wales' } },
  ],
  [AWAY]: [
    { player: { id: D, name: 'D. Unlucky', nationality: "Côte d'Ivoire" } },
    { player: { id: E, name: 'E. Booked', nationality: 'Korea Republic' } },
  ],
};
const client = {
  teamPlayers: vi.fn((teamId: number) =>
    Promise.resolve({ items: pages[teamId] ?? [], remainingToday: 7_000, totalPages: 1 }),
  ),
  // F's own profile has the country their team's pages leave out.
  playerProfile: vi.fn((id: number) =>
    Promise.resolve({
      items:
        id === F ? [{ player: { id: F, name: 'F. Unlisted', nationality: 'Nigeria' } }] : [],
      remainingToday: 6_999,
    }),
  ),
};

const storage = new StorageService();
const photos = new PlayerPhotoService(prisma as unknown as PrismaService, storage);
photos.pauseMs = 0;
const importer = new FeedImportService(prisma as unknown as PrismaService, undefined, photos);
const profiles = new PlayerProfileService(
  prisma as unknown as PrismaService,
  client as unknown as ApiFootballClient,
);
profiles.pauseMs = 0;
/** The club's storage, as the match page sees it: a freshly signed address per photo. */
const signed = new Map<string, string>();
const media = {
  resolve: vi.fn((assetId: string) =>
    Promise.resolve(signed.has(assetId) ? { url: signed.get(assetId)!, altText: null } : null),
  ),
};
const details = new MatchDetailService(
  prisma as unknown as PrismaService,
  new FootballService(prisma as unknown as PrismaService),
  media as unknown as MediaService,
);

const stamp = Date.now();
let competitionId: string;
let seasonId: string;
let homeTeamId: string;
let awayTeamId: string;
let matchId: string;
let squadPlayerId: string;
// What the club's match adds, removed again at the end.
let clubMatchId: string | undefined;
const clubPlayerIds: string[] = [];
const assetIds: string[] = [];
const sitePlayerIds: string[] = [];

function fixture(): ApiFixture {
  const kickoff = new Date('2031-04-01T17:00:00Z');
  return {
    fixture: {
      id: FIXTURE,
      date: kickoff.toISOString(),
      timestamp: kickoff.getTime() / 1000,
      venue: { name: 'Pitch Test Ground' },
      status: { short: 'FT', elapsed: 90 },
    },
    league: {
      id: LEAGUE,
      name: 'Pitch Test League',
      season: 2030,
      round: 'Regular Season - 1',
    },
    teams: {
      home: { id: HOME, name: 'Pitch Home FC' },
      away: { id: AWAY, name: 'Pitch Away FC' },
    },
    goals: { home: 2, away: 0 },
    lineups: [
      {
        team: { id: HOME },
        formation: '4-3-3',
        startXI: [
          { player: { id: A, name: 'A. Keeper', number: 1, pos: 'G', grid: '1:1' } },
          { player: { id: B, name: 'B. Back', number: 5, pos: 'D', grid: '2:1' } },
        ],
        substitutes: [{ player: { id: C, name: 'C. Sub', number: 14, pos: 'D', grid: null } }],
      },
      {
        team: { id: AWAY },
        formation: '4-4-2',
        startXI: [
          { player: { id: D, name: 'D. Unlucky', number: 1, pos: 'G', grid: '1:1' } },
          { player: { id: E, name: 'E. Booked', number: 4, pos: 'D', grid: '2:1' } },
        ],
        substitutes: [
          { player: { id: F, name: 'F. Unlisted', number: 16, pos: 'M', grid: null } },
        ],
      },
    ],
    events: [
      {
        time: { elapsed: 5, extra: null },
        team: { id: HOME },
        player: { id: A, name: 'A. Keeper' },
        assist: { id: B, name: 'B. Back' },
        type: 'Goal',
        detail: 'Normal Goal',
      },
      {
        // The provider names the player coming on first here; who was on the pitch says
        // otherwise, and the importer goes by that.
        time: { elapsed: 17, extra: null },
        team: { id: HOME },
        player: { id: C, name: 'C. Sub' },
        assist: { id: B, name: 'B. Back' },
        type: 'subst',
        detail: 'Substitution 1',
      },
      {
        time: { elapsed: 22, extra: null },
        team: { id: AWAY },
        player: { id: E, name: 'E. Booked' },
        assist: { id: null, name: null },
        type: 'Card',
        detail: 'Yellow Card',
      },
      {
        time: { elapsed: 30, extra: null },
        team: { id: HOME },
        player: { id: D, name: 'D. Unlucky' },
        assist: { id: null, name: null },
        type: 'Goal',
        detail: 'Own Goal',
      },
      {
        time: { elapsed: 70, extra: null },
        team: { id: AWAY },
        player: { id: E, name: 'E. Booked' },
        assist: { id: null, name: null },
        type: 'Card',
        detail: 'Second Yellow card',
      },
    ],
  };
}

beforeAll(async () => {
  // The bucket, as the API makes it on boot; a fresh storage server has none.
  await storage.onModuleInit();
  vi.stubGlobal('fetch', fetchMock);
  competitionId = randomUUID();
  await prisma.competition.create({
    data: { id: competitionId, slug: `pitch-league-${stamp}`, externalRef: ref(LEAGUE) },
  });
  seasonId = randomUUID();
  await prisma.season.create({ data: { id: seasonId, competitionId, label: '2030/31' } });
  homeTeamId = randomUUID();
  awayTeamId = randomUUID();
  for (const [id, feedId, name] of [
    [homeTeamId, HOME, 'Pitch Home FC'],
    [awayTeamId, AWAY, 'Pitch Away FC'],
  ] as const) {
    await prisma.team.create({
      data: {
        id,
        slug: `pitch-${feedId}-${stamp}`,
        externalRef: ref(feedId),
        translations: { create: { locale: 'en', name, shortName: name } },
      },
    });
  }
  matchId = randomUUID();
  await prisma.match.create({
    data: {
      id: matchId,
      seasonId,
      homeTeamId,
      awayTeamId,
      kickoffAt: new Date('2031-04-01T17:00:00Z'),
      status: 'finished',
      homeScore: 2,
      awayScore: 0,
      externalRef: ref(FIXTURE),
    },
  });
  // A squad member whose nationality the club recorded itself.
  squadPlayerId = randomUUID();
  await prisma.player.create({
    data: {
      id: squadPlayerId,
      slug: `pitch-keeper-${stamp}`,
      teamId: homeTeamId,
      position: 'goalkeeper',
      nationality: 'PS',
      translations: {
        create: { locale: 'en', fullName: 'Aziz Keeper', shortName: 'A. Keeper' },
      },
    },
  });
});

afterAll(async () => {
  vi.unstubAllGlobals();
  const refs = PLAYERS.map(ref);
  const hosted = await prisma.feedPlayerPhoto.findMany({
    where: { externalRef: { in: refs }, version: { not: null } },
  });
  for (const row of hosted) {
    await storage.delete(
      playerPhotoStorageKey(Number(row.externalRef.split(':')[1]), row.version!),
    );
  }
  await prisma.feedPlayerPhoto.deleteMany({ where: { externalRef: { in: refs } } });
  await prisma.feedPlayerProfile.deleteMany({ where: { externalRef: { in: refs } } });
  await prisma.match.deleteMany({ where: { id: matchId } });
  await prisma.player.deleteMany({ where: { id: squadPlayerId } });
  if (clubMatchId) await prisma.match.deleteMany({ where: { id: clubMatchId } });
  await prisma.player.deleteMany({ where: { id: { in: clubPlayerIds } } });
  await prisma.mediaAsset.deleteMany({ where: { id: { in: assetIds } } });
  await prisma.clubSitePlayer.deleteMany({ where: { id: { in: sitePlayerIds } } });
  await prisma.feedPlayerPhoto.deleteMany({ where: { externalRef: ref(FORMER) } });
  await prisma.team.deleteMany({ where: { id: { in: [homeTeamId, awayTeamId] } } });
  await prisma.season.deleteMany({ where: { competitionId } });
  await prisma.competition.deleteMany({ where: { id: competitionId } });
  await closeDatabase();
});

describe('the starting eleven on a pitch (integration)', () => {
  it("imports the lineup, then copies the players' photos once it is stored", async () => {
    const result = await importer.importMatchDetail(matchId, fixture(), { clubTeamId: 4481 });
    expect(result).toMatchObject({ skipped: false, eventsAdded: 5 });
    await photos.settled();

    const rows = await prisma.feedPlayerPhoto.findMany({
      where: { externalRef: { in: PLAYERS.map(ref) } },
    });
    const version = (id: number) => rows.find((r) => r.externalRef === ref(id))?.version;
    expect(version(A)).toMatch(/^[0-9a-f]{12}$/);
    expect(version(E)).toMatch(/^[0-9a-f]{12}$/);
    expect(version(F)).toMatch(/^[0-9a-f]{12}$/);
    // The same picture for two players is the provider's stand-in: no photo for either.
    expect(version(B)).toBeNull();
    expect(version(D)).toBeNull();
    // Nothing at the provider: no photo, recorded so it is not asked again tomorrow.
    expect(version(C)).toBeNull();
    expect(rows).toHaveLength(6);

    const copy = await photos.read(A);
    expect(copy?.body.equals(photoOf(A))).toBe(true);
    expect(await photos.read(B)).toBeNull();

    // The provider's image host only, and only for the six lineup players.
    const asked = fetchMock.mock.calls.map(([input]) => new URL(urlOf(input)).hostname);
    expect(new Set(asked)).toEqual(new Set(['media.api-sports.io']));
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });

  it("reads each team's season pages once for the nationalities, and remembers who is missing", async () => {
    const pass = await profiles.syncPending({
      teams: 8,
      deadlineAt: Date.now() + 30_000,
      now: new Date(),
      fallbackSeason: 2026,
      lookups: 30,
    });
    expect(client.teamPlayers).toHaveBeenCalledWith(HOME, 2030, 1);
    expect(client.teamPlayers).toHaveBeenCalledWith(AWAY, 2030, 1);
    expect(client.playerProfile.mock.calls).toEqual([[F]]);
    expect(pass).toMatchObject({ stored: 6, unlisted: 1, lookups: 1, more: false });

    const stored = await prisma.feedPlayerProfile.findMany({
      where: { externalRef: { in: PLAYERS.map(ref) } },
      orderBy: { externalRef: 'asc' },
    });
    expect(stored.map((p) => [p.externalRef, p.nationality, p.listed])).toEqual([
      [ref(A), 'Israel', true],
      [ref(B), 'Ghana', true],
      [ref(C), 'England', true],
      [ref(G), 'Wales', true],
      [ref(D), "Côte d'Ivoire", true],
      [ref(E), 'Korea Republic', true],
      [ref(F), 'Nigeria', false],
    ]);

    // Nobody left to look for: the next run asks the provider nothing.
    client.teamPlayers.mockClear();
    client.playerProfile.mockClear();
    await profiles.syncPending({
      teams: 8,
      deadlineAt: Date.now() + 30_000,
      now: new Date(),
      fallbackSeason: 2026,
      lookups: 30,
    });
    expect(client.teamPlayers).not.toHaveBeenCalled();
    expect(client.playerProfile).not.toHaveBeenCalled();
  });

  it('gives every player a place, a photo the club serves, a flag and what they did', async () => {
    // The keeper turns out to be a squad member, with a nationality the club recorded, and
    // an operator added a booking the feed never reported — by squad id, as the console does.
    await prisma.matchLineupEntry.updateMany({
      where: { matchId, externalRef: ref(A) },
      data: { playerId: squadPlayerId },
    });
    await prisma.matchEvent.create({
      data: {
        id: randomUUID(),
        matchId,
        type: 'yellow_card',
        minute: 85,
        teamId: homeTeamId,
        playerId: squadPlayerId,
      },
    });

    const view = await details.detail(matchId, 'he');
    expect(view.lineup.homeFormation).toBe('4-3-3');
    expect(view.lineup.awayFormation).toBe('4-4-2');

    const [a, b, c] = view.lineup.home;
    const [d, e, f] = view.lineup.away;
    expect(a).toMatchObject({
      squadNumber: 1,
      grid: '1:1',
      nationality: 'PS',
      goals: 1,
      yellowCards: 1,
      redCard: false,
      subOffMinute: null,
    });
    expect(a!.photoUrl).toMatch(
      /^\/api\/v1\/football\/player-photos\/990300010\?v=[0-9a-f]{12}$/,
    );
    expect(b).toMatchObject({
      grid: '2:1',
      photoUrl: null,
      nationality: 'GH',
      subOffMinute: 17,
      subOnMinute: null,
      goals: 0,
    });
    expect(c).toMatchObject({
      isStarting: false,
      grid: null,
      photoUrl: null,
      nationality: 'GB-ENG',
      subOnMinute: 17,
      subOffMinute: null,
    });
    expect(d).toMatchObject({ grid: '1:1', photoUrl: null, nationality: 'CI', goals: 0 });
    expect(e).toMatchObject({ nationality: 'KR', yellowCards: 2, redCard: true });
    expect(e!.photoUrl).toMatch(/^\/api\/v1\/football\/player-photos\/990300021\?v=/);
    expect(f).toMatchObject({ nationality: 'NG', subOnMinute: null });

    // The timeline reads the substitution the same way round as the pitch.
    const sub = view.events.find((ev) => ev.type === 'substitution');
    expect(sub).toMatchObject({ playerName: 'B. Back', relatedPlayerName: 'C. Sub' });

    expect(JSON.stringify(view)).not.toContain('api-sports');
  });

  it("gives the club's players their photos in the club's kit, and a former player facing the club the feed's", async () => {
    const club = await prisma.team.findFirst({ where: { isClub: true } });
    if (!club) throw new Error('No club team seeded — run db:seed-football first');

    // Shirts nobody on the club website's page wears, so that these players' kit photos are
    // found by name alone.
    const onPage = new Set(
      (await prisma.clubSitePlayer.findMany({ select: { shirtNumber: true } })).map(
        (s) => s.shirtNumber,
      ),
    );
    const free = Array.from({ length: 40 }, (_, i) => 99 - i).filter((n) => !onPage.has(n));
    expect(free.length).toBeGreaterThanOrEqual(3);
    const [kitNumber, copyNumber, uploadNumber] = free as [number, number, number];

    const stored = async (storageKey: string) => {
      const id = randomUUID();
      assetIds.push(id);
      await prisma.mediaAsset.create({
        data: { id, storageKey, status: 'ready', declaredMimeType: 'image/png' },
      });
      signed.set(id, `https://storage.test/${storageKey}?X-Amz-Expires=4500`);
      return id;
    };
    const squadPlayer = async (
      fullName: string,
      squadNumber: number,
      photoAssetId: string,
      rest: { isActive?: boolean; externalRef?: string } = {},
    ) => {
      const id = randomUUID();
      clubPlayerIds.push(id);
      await prisma.player.create({
        data: {
          id,
          slug: `pitch-club-${stamp}-${clubPlayerIds.length}`,
          teamId: club.id,
          squadNumber,
          position: 'midfielder',
          photoAssetId,
          ...rest,
          translations: {
            create: { locale: 'en', fullName, shortName: fullName.split(' ').at(-1)! },
          },
        },
      });
      return id;
    };
    const sitePlayer = async (nameEn: string, shirtNumber: number, version: string) => {
      const id = randomUUID();
      sitePlayerIds.push(id);
      await prisma.clubSitePlayer.create({
        data: {
          id,
          nameAr: nameEn,
          nameEn,
          nameHe: nameEn,
          shirtNumber,
          version,
          listed: true,
          checkedAt: new Date(),
        },
      });
      return id;
    };

    // The website's photo, copied with the squad, and the same photo copied from its page.
    const kitPlayer = await squadPlayer(
      'Karim Kitman',
      kitNumber,
      await stored(`media/club-site/pitch-${stamp}-kit`),
    );
    const kitSiteId = await sitePlayer('Karim Kitman', kitNumber, 'a1b2c3d4e5f6');
    // The website's photo, copied with the squad, and no copy from its page to use instead.
    const copyAsset = await stored(`media/club-site/pitch-${stamp}-copy`);
    const copyPlayer = await squadPlayer('Wasim Webcopy', copyNumber, copyAsset);
    // An editor's own upload, which comes first even when the page has a photo too.
    const uploadAsset = await stored(`media/${randomUUID()}-0123456789abcdef.png`);
    const uploadPlayer = await squadPlayer('Umar Uploaded', uploadNumber, uploadAsset);
    await sitePlayer('Umar Uploaded', uploadNumber, 'b1b2c3d4e5f6');
    // A player who has left, with the website's photo of him still on file, whom the feed
    // still knows by the id he was linked by.
    const formerPlayer = await squadPlayer(
      'Fadi Former',
      7,
      await stored(`media/club-site/pitch-${stamp}-former`),
      { isActive: false, externalRef: ref(FORMER) },
    );
    await prisma.feedPlayerPhoto.create({
      data: { externalRef: ref(FORMER), version: 'c1c2c3d4e5f6', checkedAt: new Date() },
    });

    const clubMatch = randomUUID();
    clubMatchId = clubMatch;
    await prisma.match.create({
      data: {
        id: clubMatch,
        seasonId,
        homeTeamId: club.id,
        awayTeamId,
        kickoffAt: new Date('2031-04-08T17:00:00Z'),
        status: 'finished',
        homeScore: 0,
        awayScore: 0,
      },
    });
    const row = (teamId: string, playerId: string, squadNumber: number, feedRef?: string) => ({
      id: randomUUID(),
      matchId: clubMatch,
      teamId,
      playerId,
      squadNumber,
      externalRef: feedRef ?? null,
    });
    await prisma.matchLineupEntry.createMany({
      data: [
        row(club.id, kitPlayer, kitNumber),
        row(club.id, copyPlayer, copyNumber),
        row(club.id, uploadPlayer, uploadNumber),
        row(awayTeamId, formerPlayer, 7, ref(FORMER)),
      ],
    });

    const view = await details.detail(clubMatch, 'en');
    const drawn = (side: 'home' | 'away', squadNumber: number) => {
      const entry = view.lineup[side].find((e) => e.squadNumber === squadNumber);
      return { photoUrl: entry?.photoUrl, kitPhoto: entry?.kitPhoto };
    };
    // The page's copy, under its versioned path, which apps can cache for a year, rather than
    // the squad's copy of the same picture, whose address is signed afresh every 15 minutes.
    expect(drawn('home', kitNumber)).toEqual({
      photoUrl: hostedClubPhotoPath(kitSiteId, 'a1b2c3d4e5f6'),
      kitPhoto: true,
    });
    expect(drawn('home', copyNumber)).toEqual({
      photoUrl: signed.get(copyAsset),
      kitPhoto: true,
    });
    expect(drawn('home', uploadNumber)).toEqual({
      photoUrl: signed.get(uploadAsset),
      kitPhoto: false,
    });
    // Not the club's studio photo of him in the club's kit: the feed's, as for anyone else
    // in that lineup.
    expect(drawn('away', 7)).toEqual({
      photoUrl: `/api/v1/football/player-photos/${FORMER}?v=c1c2c3d4e5f6`,
      kitPhoto: false,
    });
  });
});
