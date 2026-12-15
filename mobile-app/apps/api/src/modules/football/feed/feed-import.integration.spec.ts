import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import type { PrismaService } from '@/shared/database/prisma.service';
import type { ApiFixture } from './api-football.types';
import { FeedImportService } from './feed-import.service';

/**
 * The live data feed's writes, against a real database.
 *
 * The unit suite proves the translation; this proves the writes land where the app reads
 * them, that a club match seeded before the feed existed is taken over rather than
 * duplicated, that a second identical poll writes nothing, and that a match staff have taken
 * over is left alone.
 *
 * Everything here uses its own rows — a competition, an opponent, a match dated years away
 * from any seeded fixture, and squad players in shirts nobody wears — and puts back the
 * shared rows it touches, the club's external reference and one squad player's, so it can
 * run against a developer's database as well as CI's.
 */

const CLUB_FEED_ID = 4481;
const LEAGUE = { id: 990_000_003, name: 'Feedtest League', season: 2030 };
const OPPONENT = { id: 990_000_002, name: 'Feedtest Rovers FC' };
const FIXTURE_ID = 990_000_001;
const KICKOFF = new Date('2031-03-01T18:00:00Z');

const importer = new FeedImportService(prisma as unknown as PrismaService);

let clubId: string;
let clubRefBefore: string | null;
let opponentId: string;
let matchId: string;
let squadPlayer: {
  id: string;
  number: number;
  /** Their name as the feed's lineups write it: "I. Shabiro". */
  feedName: string;
  refBefore: string | null;
} | null = null;
const competitionIds: string[] = [];
/** Squad players this file adds, two to a shirt; removed again at the end. */
const addedPlayerIds: string[] = [];

function providerFixture(overrides: Partial<ApiFixture> = {}): ApiFixture {
  return {
    fixture: {
      id: FIXTURE_ID,
      date: KICKOFF.toISOString(),
      // An hour off the seeded time, as kick-off times often are once confirmed.
      timestamp: KICKOFF.getTime() / 1000 + 3600,
      venue: { name: 'Doha Stadium' },
      status: { short: 'FT', elapsed: 90 },
    },
    league: { ...LEAGUE, round: 'Regular Season - 3' },
    teams: {
      home: { id: CLUB_FEED_ID, name: 'Bnei Sakhnin' },
      away: { id: OPPONENT.id, name: OPPONENT.name },
    },
    goals: { home: 2, away: 1 },
    ...overrides,
  };
}

beforeAll(async () => {
  const club = await prisma.team.findFirst({ where: { isClub: true } });
  if (!club) throw new Error('No club team seeded — run db:seed-football first');
  clubId = club.id;
  clubRefBefore = club.externalRef;
  // The club as the feed would first find it: not yet linked.
  await prisma.team.update({ where: { id: clubId }, data: { externalRef: null } });

  // A squad player the feed can link by shirt number and surname.
  const players = await prisma.player.findMany({
    where: { teamId: clubId, isActive: true, squadNumber: { not: null } },
    include: { translations: { where: { locale: 'en' } } },
  });
  // One with a plain given name and family name, which the feed writes as an initial and the
  // family name (see feedNameAgrees).
  const player = players.find((p) =>
    /^[A-Za-z]+ [A-Za-z]{4,}$/.test(p.translations[0]?.fullName ?? ''),
  );
  const fullName = player?.translations[0]?.fullName;
  if (player && fullName) {
    const [given, family] = fullName.split(' ');
    squadPlayer = {
      id: player.id,
      number: player.squadNumber!,
      feedName: `${given![0]}. ${family}`,
      refBefore: player.externalRef,
    };
    await prisma.player.update({ where: { id: player.id }, data: { externalRef: null } });
  }

  // What a seed or an operator left behind before the feed was switched on: the club's
  // match against a club the provider spells differently.
  const competition = await prisma.competition.create({
    data: { id: randomUUID(), slug: `feedtest-seeded-${Date.now()}` },
  });
  competitionIds.push(competition.id);
  const season = await prisma.season.create({
    data: { id: randomUUID(), competitionId: competition.id, label: '2030/31' },
  });
  opponentId = randomUUID();
  await prisma.team.create({
    data: {
      id: opponentId,
      slug: `feedtest-rovers-${Date.now()}`,
      translations: { create: { locale: 'en', name: 'Feedtest Rovers', shortName: 'Rovers' } },
    },
  });
  matchId = randomUUID();
  await prisma.match.create({
    data: {
      id: matchId,
      externalRef: `seed:feedtest:${Date.now()}`,
      seasonId: season.id,
      homeTeamId: clubId,
      awayTeamId: opponentId,
      kickoffAt: KICKOFF,
    },
  });
});

afterAll(async () => {
  await prisma.match.deleteMany({ where: { id: matchId } });
  await prisma.player.deleteMany({ where: { id: { in: addedPlayerIds } } });
  await prisma.team.deleteMany({ where: { id: opponentId } });
  await prisma.team.update({ where: { id: clubId }, data: { externalRef: clubRefBefore } });
  if (squadPlayer) {
    await prisma.player.update({
      where: { id: squadPlayer.id },
      data: { externalRef: squadPlayer.refBefore },
    });
  }
  const created = await prisma.competition.findMany({
    where: { externalRef: `api-football:${LEAGUE.id}` },
    select: { id: true },
  });
  await prisma.competition.deleteMany({
    where: { id: { in: [...competitionIds, ...created.map((c) => c.id)] } },
  });
  await closeDatabase();
});

describe('live data feed import (integration)', () => {
  it('takes over the seeded club match instead of adding a second one', async () => {
    const summary = await importer.importFixtures([providerFixture()], {
      leagueId: 383,
      clubTeamId: CLUB_FEED_ID,
      season: LEAGUE.season,
    });
    expect(summary).toMatchObject({ created: 0, updated: 1 });

    const match = await prisma.match.findUniqueOrThrow({ where: { id: matchId } });
    expect(match).toMatchObject({
      externalRef: `api-football:${FIXTURE_ID}`,
      status: 'finished',
      homeScore: 2,
      awayScore: 1,
      round: 'Round 3',
      venueName: 'Doha Stadium',
      homeTeamId: clubId,
      awayTeamId: opponentId,
    });
    expect(match.kickoffAt.getTime()).toBe(KICKOFF.getTime() + 3600 * 1000);

    // The club and the differently spelled opponent are linked, not duplicated.
    expect((await prisma.team.findUniqueOrThrow({ where: { id: clubId } })).externalRef).toBe(
      `api-football:${CLUB_FEED_ID}`,
    );
    expect(
      (await prisma.team.findUniqueOrThrow({ where: { id: opponentId } })).externalRef,
    ).toBe(`api-football:${OPPONENT.id}`);
    expect(
      await prisma.match.count({ where: { externalRef: `api-football:${FIXTURE_ID}` } }),
    ).toBe(1);
  });

  it('writes nothing when the next run reports the same thing', async () => {
    const before = await prisma.match.findUniqueOrThrow({ where: { id: matchId } });
    const summary = await importer.importFixtures([providerFixture()], {
      leagueId: 383,
      clubTeamId: CLUB_FEED_ID,
      season: LEAGUE.season,
    });
    expect(summary).toMatchObject({ unchanged: 1, updated: 0, created: 0 });
    const after = await prisma.match.findUniqueOrThrow({ where: { id: matchId } });
    expect(after.version).toBe(before.version);
  });

  const lineups = (
    clubGrid = '1:1',
    clubId = 990_000_010,
  ): NonNullable<ApiFixture['lineups']> => [
    {
      team: { id: CLUB_FEED_ID },
      formation: '4-3-3',
      startXI: [
        {
          player: {
            id: clubId,
            name: squadPlayer?.feedName ?? 'X. Nobody',
            number: squadPlayer?.number ?? 99,
            pos: 'F',
            grid: clubGrid,
          },
        },
      ],
      substitutes: [],
    },
    {
      team: { id: OPPONENT.id },
      formation: '4-4-2',
      startXI: [
        { player: { id: 990_000_020, name: 'R. Opponent', number: 9, pos: 'F', grid: '4:1' } },
      ],
      substitutes: [],
    },
  ];

  const goals = (): NonNullable<ApiFixture['events']> => [
    {
      time: { elapsed: 12, extra: null },
      team: { id: CLUB_FEED_ID },
      player: { id: 990_000_010, name: 'X. Scorer' },
      assist: { id: null, name: null },
      type: 'Goal',
      detail: 'Normal Goal',
    },
    {
      time: { elapsed: 40, extra: null },
      team: { id: OPPONENT.id },
      player: { id: 990_000_020, name: 'R. Opponent' },
      assist: { id: null, name: null },
      type: 'Goal',
      detail: 'Normal Goal',
    },
    {
      time: { elapsed: 90, extra: 3 },
      team: { id: CLUB_FEED_ID },
      player: { id: 990_000_010, name: 'X. Scorer' },
      assist: { id: null, name: null },
      type: 'Goal',
      detail: 'Penalty',
    },
  ];

  it('stores the timeline, lineups and statistics where the match page reads them', async () => {
    const result = await importer.importMatchDetail(
      matchId,
      providerFixture({
        events: goals(),
        lineups: lineups(),
        statistics: [
          {
            team: { id: CLUB_FEED_ID },
            statistics: [{ type: 'Ball Possession', value: '58%' }],
          },
          {
            team: { id: OPPONENT.id },
            statistics: [{ type: 'Ball Possession', value: '42%' }],
          },
        ],
      }),
      { clubTeamId: CLUB_FEED_ID },
    );
    expect(result).toMatchObject({ skipped: false, eventsAdded: 3, eventsRetracted: 0 });

    const events = await prisma.matchEvent.findMany({
      where: { matchId, deletedAt: null },
      orderBy: [{ minute: 'asc' }],
    });
    expect(events.map((e) => [e.type, e.minute, e.stoppageMinute])).toEqual([
      ['goal', 12, null],
      ['goal', 40, null],
      ['penalty_scored', 90, 3],
    ]);
    expect(events[1]).toMatchObject({
      teamId: opponentId,
      playerName: 'R. Opponent',
      playerId: null,
    });

    if (squadPlayer) {
      // Linked by shirt number and surname, so the goal shows under the squad's own name.
      expect(events[0]).toMatchObject({
        teamId: clubId,
        playerId: squadPlayer.id,
        playerName: null,
      });
      expect(
        (await prisma.player.findUniqueOrThrow({ where: { id: squadPlayer.id } })).externalRef,
      ).toBe('api-football:990000010');
    }

    expect(await prisma.matchLineupEntry.count({ where: { matchId } })).toBe(2);
    const stats = await prisma.matchTeamStats.findMany({ where: { matchId } });
    expect(stats.map((s) => s.possessionPercent).sort()).toEqual([42, 58]);
  });

  it('adds nothing on an identical poll, and retracts a goal the feed withdraws', async () => {
    const detail = (events: NonNullable<ApiFixture['events']>) =>
      providerFixture({ events, lineups: lineups(), goals: { home: 1, away: 1 } });

    const same = await importer.importMatchDetail(matchId, detail(goals()), {
      clubTeamId: CLUB_FEED_ID,
    });
    expect(same).toMatchObject({ eventsAdded: 0, eventsRetracted: 0 });

    const ruledOut = await importer.importMatchDetail(matchId, detail(goals().slice(0, 2)), {
      clubTeamId: CLUB_FEED_ID,
    });
    expect(ruledOut).toMatchObject({ eventsAdded: 0, eventsRetracted: 1 });
    const withdrawn = await prisma.matchEvent.findFirstOrThrow({
      where: { matchId, type: 'penalty_scored' },
    });
    expect(withdrawn.deletedReason).toBe('Withdrawn by the live data feed');

    // An empty list is a hiccup, not every goal ruled out at once.
    const empty = await importer.importMatchDetail(matchId, detail([]), {
      clubTeamId: CLUB_FEED_ID,
    });
    expect(empty.eventsRetracted).toBe(0);
    expect(await prisma.matchEvent.count({ where: { matchId, deletedAt: null } })).toBe(2);
  });

  it("keeps where each starter stands, both formations and every player's feed id", async () => {
    const lineup = await prisma.matchLineupEntry.findMany({
      where: { matchId },
      orderBy: { externalRef: 'asc' },
    });
    expect(lineup.map((e) => [e.externalRef, e.grid, e.isStarting])).toEqual([
      ['api-football:990000010', '1:1', true],
      ['api-football:990000020', '4:1', true],
    ]);
    const match = await prisma.match.findUniqueOrThrow({ where: { id: matchId } });
    expect([match.homeFormation, match.awayFormation]).toEqual(['4-3-3', '4-4-2']);

    // The players each event names, by the same ids and the same way round as the names.
    const events = await prisma.matchEvent.findMany({
      where: { matchId, deletedAt: null },
      orderBy: { minute: 'asc' },
    });
    expect(
      events.map((e) => [e.minute, e.playerExternalRef, e.relatedPlayerExternalRef]),
    ).toEqual([
      [12, 'api-football:990000010', null],
      [40, 'api-football:990000020', null],
    ]);
  });

  it("gives events stored before the feed kept players' ids those ids on the next read", async () => {
    await prisma.matchEvent.updateMany({
      where: { matchId },
      data: { playerExternalRef: null, relatedPlayerExternalRef: null },
    });
    const result = await importer.importMatchDetail(
      matchId,
      providerFixture({
        events: goals().slice(0, 2),
        lineups: lineups(),
        goals: { home: 1, away: 1 },
      }),
      { clubTeamId: CLUB_FEED_ID },
    );
    expect(result).toMatchObject({ eventsAdded: 0, eventsRetracted: 0 });
    const events = await prisma.matchEvent.findMany({
      where: { matchId, deletedAt: null },
      orderBy: { minute: 'asc' },
    });
    expect(events.map((e) => e.playerExternalRef)).toEqual([
      'api-football:990000010',
      'api-football:990000020',
    ]);
    // The same rows, not new ones: two standing and the one withdrawn earlier.
    expect(await prisma.matchEvent.count({ where: { matchId } })).toBe(3);
  });

  it("rewrites the lineup when only a starter's place on the pitch changes", async () => {
    await importer.importMatchDetail(
      matchId,
      providerFixture({
        events: goals().slice(0, 2),
        lineups: lineups('2:1'),
        goals: { home: 1, away: 1 },
      }),
      { clubTeamId: CLUB_FEED_ID },
    );
    const starter = await prisma.matchLineupEntry.findFirstOrThrow({
      where: { matchId, externalRef: 'api-football:990000010' },
    });
    expect(starter.grid).toBe('2:1');
    expect(await prisma.matchLineupEntry.count({ where: { matchId } })).toBe(2);
  });

  it('knows a squad player the feed names by a second id in a lineup, by shirt and surname', async () => {
    if (!squadPlayer) return;
    // The timeline still names them 990000010; the lineup, as the provider sometimes does,
    // by another id.
    await importer.importMatchDetail(
      matchId,
      providerFixture({
        events: goals().slice(0, 2),
        lineups: lineups('2:1', 990_000_099),
        goals: { home: 1, away: 1 },
      }),
      { clubTeamId: CLUB_FEED_ID },
    );
    const row = await prisma.matchLineupEntry.findFirstOrThrow({
      where: { matchId, externalRef: 'api-football:990000099' },
    });
    expect(row.playerId).toBe(squadPlayer.id);
    // The id they were first linked by stays theirs.
    const player = await prisma.player.findUniqueOrThrow({ where: { id: squadPlayer.id } });
    expect(player.externalRef).toBe('api-football:990000010');
  });

  it('tells two squad players in one shirt apart by name, and links neither when both agree', async () => {
    // Shirts no active squad player wears, so that each holds only the players added here.
    const worn = new Set(
      (
        await prisma.player.findMany({
          where: { teamId: clubId, isActive: true },
          select: { squadNumber: true },
        })
      ).map((p) => p.squadNumber),
    );
    const free = Array.from({ length: 40 }, (_, i) => 99 - i).filter((n) => !worn.has(n));
    expect(free.length).toBeGreaterThanOrEqual(3);
    const [shared, twins, single] = free as [number, number, number];

    const stamp = Date.now();
    const add = async (number: number, fullName: string, idStart = '') => {
      const id = idStart + randomUUID().slice(idStart.length);
      addedPlayerIds.push(id);
      await prisma.player.create({
        data: {
          id,
          slug: `feedtest-${stamp}-${addedPlayerIds.length}`,
          teamId: clubId,
          squadNumber: number,
          position: 'midfielder',
          translations: {
            create: { locale: 'en', fullName, shortName: fullName.split(' ').at(-1)! },
          },
        },
      });
      return id;
    };
    // In each shared shirt the player who is not the feed's sorts first, so that taking the
    // first player whose name has any word in common with the feed's would take him.
    const halaf = await add(shared, 'Mohammad Halaf', '00000000');
    const abuYunes = await add(shared, 'Mohammad Abu Yunes', 'ffffffff');
    const ganames = [
      await add(twins, 'Mohamad Ganame', '00000000'),
      await add(twins, 'Muhammad Ganame', 'ffffffff'),
    ];
    // Stored as the club website spells him; the feed has spellings of its own.
    const boshank = await add(single, 'Jabier Boshank');

    const card = (id: number, name: string, minute: number) => ({
      time: { elapsed: minute, extra: null },
      team: { id: CLUB_FEED_ID },
      player: { id, name },
      assist: { id: null, name: null },
      type: 'Card',
      detail: 'Yellow Card',
    });
    const starter = (id: number, name: string, number: number, grid: string) => ({
      player: { id, name, number, pos: 'M', grid },
    });
    const result = await importer.importMatchDetail(
      matchId,
      providerFixture({
        goals: { home: 1, away: 1 },
        events: [
          ...goals().slice(0, 2),
          card(990_000_031, 'Mohammad Abu Yunes', 50),
          card(990_000_033, 'Jubayer Bushnak', 60),
        ],
        lineups: [
          {
            team: { id: CLUB_FEED_ID },
            formation: '4-3-3',
            startXI: [
              starter(990_000_031, 'M. Abu Yunes', shared, '3:1'),
              starter(990_000_032, 'M. Ganame', twins, '3:2'),
              starter(990_000_033, 'J. Bushnaq', single, '4:1'),
            ],
            substitutes: [],
          },
          lineups()[1]!,
        ],
      }),
      { clubTeamId: CLUB_FEED_ID },
    );
    expect(result.skipped).toBe(false);

    const refOf = async (id: string) =>
      (await prisma.player.findUniqueOrThrow({ where: { id } })).externalRef;
    const rowOf = (ref: string) =>
      prisma.matchLineupEntry.findFirstOrThrow({ where: { matchId, externalRef: ref } });

    // The one whose name agrees, not the other Mohammad in his shirt; his card is his.
    expect(await refOf(abuYunes)).toBe('api-football:990000031');
    expect(await refOf(halaf)).toBeNull();
    expect((await rowOf('api-football:990000031')).playerId).toBe(abuYunes);
    const booked = await prisma.matchEvent.findFirstOrThrow({
      where: { matchId, playerExternalRef: 'api-football:990000031', deletedAt: null },
    });
    expect(booked.playerId).toBe(abuYunes);

    // Both names agree: a guess would be permanent, so nobody is linked and the row keeps
    // the feed's name.
    for (const id of ganames) expect(await refOf(id)).toBeNull();
    expect(await rowOf('api-football:990000032')).toMatchObject({
      playerId: null,
      playerName: 'M. Ganame',
    });

    // "J. Bushnaq" and "Jubayer Bushnak" are the website's "Jabier Boshank".
    expect(await refOf(boshank)).toBe('api-football:990000033');
    expect((await rowOf('api-football:990000033')).playerId).toBe(boshank);
  });

  it('leaves a match alone once staff have taken it over', async () => {
    await prisma.match.update({ where: { id: matchId }, data: { feedPausedAt: new Date() } });
    const before = await prisma.match.findUniqueOrThrow({ where: { id: matchId } });

    const result = await importer.importMatchDetail(
      matchId,
      providerFixture({ goals: { home: 5, away: 0 }, events: [] }),
      { clubTeamId: CLUB_FEED_ID },
    );
    expect(result.skipped).toBe(true);

    await importer.importFixtures([providerFixture({ goals: { home: 5, away: 0 } })], {
      leagueId: 383,
      clubTeamId: CLUB_FEED_ID,
      season: LEAGUE.season,
    });
    const after = await prisma.match.findUniqueOrThrow({ where: { id: matchId } });
    expect([after.homeScore, after.awayScore]).toEqual([before.homeScore, before.awayScore]);
  });
});
