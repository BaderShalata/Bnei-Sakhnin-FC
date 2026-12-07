import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import type { PrismaService } from '@/shared/database/prisma.service';
import type { ApiFixture, ApiStandingsLeague } from './api-football.types';
import { FeedImportService } from './feed-import.service';

/**
 * How the feed meets rows that were there before it: seeded or staff-entered matches, teams
 * and competitions, and the table's deductions. Each case is one the club's real 2026/27 data
 * produced: league rounds the seed dated two days off the real kick-off, a demo fixture a day
 * from a real one against a different club, a cup the provider names differently from the
 * app, and a nine-point deduction already inside the provider's points.
 *
 * Its own rows throughout, dated 2032 so nothing seeded is within reach, and every shared row
 * it touches — the club's reference, the Toto Cup's — is put back.
 */

const CLUB = 4481;
const TEST_LEAGUE = { id: 990_100_001, name: 'Reconcile League', season: 2032 };
const STANDINGS_LEAGUE = 990_100_002;
const P = {
  united: { id: 990_100_011, name: 'Reconcile United' },
  city: { id: 990_100_012, name: 'Reconcile City' },
  athletic: { id: 990_100_013, name: 'Reconcile Athletic' },
  // The provider's spelling of the seed's "Reconcile Wanderers".
  wanderers: { id: 990_100_014, name: 'Reconsile Wandrers' },
  totoRivals: { id: 990_100_015, name: 'Reconcile Toto Rivals' },
  tableA: { id: 990_100_016, name: 'Reconcile Table A' },
  tableB: { id: 990_100_017, name: 'Reconcile Table B' },
};
const FX = {
  moved: 990_100_101,
  demoDay: 990_100_102,
  cityLater: 990_100_103,
  misspelt: 990_100_104,
  toto: 990_100_105,
};

const importer = new FeedImportService(prisma as unknown as PrismaService);
const stamp = Date.now();

let clubId: string;
let clubRefBefore: string | null;
let seededSeasonId: string;
const ours: Record<'united' | 'city' | 'wanderers', string> = {
  united: '',
  city: '',
  wanderers: '',
};
const seeded: Record<'moved' | 'demo' | 'misspelt', string> = {
  moved: '',
  demo: '',
  misspelt: '',
};
let toto: { id: string; refBefore: string | null; createdHere: boolean } | null = null;
const createdCompetitions: string[] = [];

function fx(
  id: number,
  kickoff: string,
  opponent: { id: number; name: string },
  clubHome: boolean,
  league: { id: number; name: string; season: number } = TEST_LEAGUE,
): ApiFixture {
  const club = { id: CLUB, name: 'Bnei Sakhnin' };
  return {
    fixture: {
      id,
      date: kickoff,
      timestamp: Date.parse(kickoff) / 1000,
      status: { short: 'NS', elapsed: null },
    },
    league: { ...league, round: 'Regular Season - 1' },
    teams: clubHome ? { home: club, away: opponent } : { home: opponent, away: club },
    goals: { home: null, away: null },
  };
}

async function team(slug: string, name: string): Promise<string> {
  const id = randomUUID();
  await prisma.team.create({
    data: { id, slug, translations: { create: { locale: 'en', name, shortName: name } } },
  });
  return id;
}

async function seededMatch(home: string, away: string, kickoff: string): Promise<string> {
  const id = randomUUID();
  await prisma.match.create({
    data: {
      id,
      externalRef: `seed:reconcile:${id}`,
      seasonId: seededSeasonId,
      homeTeamId: home,
      awayTeamId: away,
      kickoffAt: new Date(kickoff),
      round: 'Seeded round',
    },
  });
  return id;
}

const options = { leagueId: 383, clubTeamId: CLUB, season: TEST_LEAGUE.season };

beforeAll(async () => {
  const club = await prisma.team.findFirst({ where: { isClub: true } });
  if (!club) throw new Error('No club team seeded — run db:seed-football first');
  clubId = club.id;
  clubRefBefore = club.externalRef;

  const competition = await prisma.competition.create({
    data: { id: randomUUID(), slug: `reconcile-seeded-${stamp}` },
  });
  createdCompetitions.push(competition.id);
  seededSeasonId = (
    await prisma.season.create({
      data: { id: randomUUID(), competitionId: competition.id, label: '2032/33' },
    })
  ).id;

  ours.united = await team(`reconcile-united-${stamp}`, 'Reconcile United');
  ours.city = await team(`reconcile-city-${stamp}`, 'Reconcile City');
  ours.wanderers = await team(`reconcile-wanderers-${stamp}`, 'Reconcile Wanderers');

  // A league round the seed dated two days before the real kick-off.
  seeded.moved = await seededMatch(clubId, ours.united, '2032-04-01T18:00:00Z');
  // A demo fixture against City, a day after a real match against someone else.
  seeded.demo = await seededMatch(clubId, ours.city, '2032-05-02T17:00:00Z');
  // A real fixture whose opponent the provider spells differently.
  seeded.misspelt = await seededMatch(ours.wanderers, clubId, '2032-07-01T18:00:00Z');

  // The Toto Cup as the app knows it, under its own slug.
  const existing = await prisma.competition.findUnique({ where: { slug: 'toto-cup' } });
  if (existing) {
    toto = { id: existing.id, refBefore: existing.externalRef, createdHere: false };
    if (existing.externalRef !== 'api-football:385') {
      await prisma.competition.update({
        where: { id: existing.id },
        data: { externalRef: null },
      });
    }
  } else {
    const id = randomUUID();
    await prisma.competition.create({ data: { id, slug: 'toto-cup' } });
    toto = { id, refBefore: null, createdHere: true };
  }
});

afterAll(async () => {
  const feedRefs = Object.values(FX).map((id) => `api-football:${id}`);
  await prisma.match.deleteMany({
    where: { OR: [{ id: { in: Object.values(seeded) } }, { externalRef: { in: feedRefs } }] },
  });
  const providerTeamRefs = Object.values(P).map((t) => `api-football:${t.id}`);
  await prisma.standingRow.deleteMany({
    where: { team: { externalRef: { in: providerTeamRefs } } },
  });
  await prisma.team.deleteMany({
    where: {
      OR: [{ id: { in: Object.values(ours) } }, { externalRef: { in: providerTeamRefs } }],
    },
  });
  await prisma.team.update({ where: { id: clubId }, data: { externalRef: clubRefBefore } });

  if (toto) {
    await prisma.season.deleteMany({ where: { competitionId: toto.id, label: '2032/33' } });
    if (toto.createdHere) await prisma.competition.delete({ where: { id: toto.id } });
    else {
      await prisma.competition.update({
        where: { id: toto.id },
        data: { externalRef: toto.refBefore },
      });
    }
  }
  const feedCompetitions = await prisma.competition.findMany({
    where: {
      externalRef: {
        in: [`api-football:${TEST_LEAGUE.id}`, `api-football:${STANDINGS_LEAGUE}`],
      },
    },
    select: { id: true },
  });
  await prisma.competition.deleteMany({
    where: { id: { in: [...createdCompetitions, ...feedCompetitions.map((c) => c.id)] } },
  });
  await closeDatabase();
});

describe('reconciling the feed with existing rows (integration)', () => {
  it('takes over a seeded match two days off the real kick-off, against the same opponent', async () => {
    const summary = await importer.importFixtures(
      [fx(FX.moved, '2032-04-03T18:00:00Z', P.united, true)],
      options,
    );
    expect(summary).toMatchObject({ created: 0, updated: 1 });
    const match = await prisma.match.findUniqueOrThrow({ where: { id: seeded.moved } });
    expect(match.externalRef).toBe(`api-football:${FX.moved}`);
    expect(match.kickoffAt.toISOString()).toBe('2032-04-03T18:00:00.000Z');
    expect(match.awayTeamId).toBe(ours.united);
  });

  it("leaves a fixture against a different club alone, even a day from the feed's", async () => {
    const summary = await importer.importFixtures(
      [
        fx(FX.demoDay, '2032-05-01T18:00:00Z', P.athletic, true),
        // City is in the provider's list too, so the demo row is not a misspelling.
        fx(FX.cityLater, '2032-06-10T18:00:00Z', P.city, false),
      ],
      options,
    );
    expect(summary).toMatchObject({ created: 2, updated: 0 });
    const demo = await prisma.match.findUniqueOrThrow({ where: { id: seeded.demo } });
    expect(demo.externalRef).toMatch(/^seed:reconcile:/);
    expect(demo.awayTeamId).toBe(ours.city);
    expect(demo.round).toBe('Seeded round');
  });

  it('still takes over a match whose opponent the provider spells differently', async () => {
    const summary = await importer.importFixtures(
      [fx(FX.misspelt, '2032-07-02T12:00:00Z', P.wanderers, false)],
      options,
    );
    expect(summary).toMatchObject({ created: 0, updated: 1 });
    const match = await prisma.match.findUniqueOrThrow({ where: { id: seeded.misspelt } });
    expect(match.externalRef).toBe(`api-football:${FX.misspelt}`);
    expect(match.homeTeamId).toBe(ours.wanderers);
    expect(
      (await prisma.team.findUniqueOrThrow({ where: { id: ours.wanderers } })).externalRef,
    ).toBe(`api-football:${P.wanderers.id}`);
  });

  it('files a cup the provider names differently under the competition the app knows', async () => {
    await importer.importFixtures(
      [
        fx(FX.toto, '2032-08-01T18:00:00Z', P.totoRivals, true, {
          id: 385,
          name: 'Toto Cup Ligat Al',
          season: 2032,
        }),
      ],
      options,
    );
    const match = await prisma.match.findUniqueOrThrow({
      where: { externalRef: `api-football:${FX.toto}` },
      include: { season: true },
    });
    expect(match.season.competitionId).toBe(toto!.id);
    expect(await prisma.competition.count({ where: { slug: 'toto-cup-ligat-al' } })).toBe(0);
  });

  it("stores the deduction already inside the provider's points, and form newest first", async () => {
    // The table's own competition, already linked, so nothing seeded is adopted for it.
    const competitionId = randomUUID();
    await prisma.competition.create({
      data: {
        id: competitionId,
        slug: `reconcile-table-${stamp}`,
        externalRef: `api-football:${STANDINGS_LEAGUE}`,
      },
    });
    const row = (
      rank: number,
      t: { id: number; name: string },
      all: { win: number; draw: number; lose: number },
      points: number,
      form: string,
    ) => ({
      rank,
      team: t,
      points,
      form,
      all: { played: all.win + all.draw + all.lose, ...all, goals: { for: 10, against: 10 } },
    });
    const payload: ApiStandingsLeague = {
      league: {
        id: STANDINGS_LEAGUE,
        name: 'Reconcile Table',
        season: 2032,
        standings: [
          [
            row(1, P.tableA, { win: 4, draw: 1, lose: 0 }, 13, 'WWDWW'),
            // Ironi Tiberias, December 2026: three wins and five draws, five points.
            row(2, P.tableB, { win: 3, draw: 5, lose: 5 }, 5, 'LWDDD'),
          ],
        ],
      },
    };

    const result = await importer.importStandings(payload, { clubTeamId: CLUB });
    expect(result).toEqual({ rows: 2, formOrder: 'newest-first' });

    const rows = await prisma.standingRow.findMany({
      where: { season: { competitionId } },
      orderBy: { position: 'asc' },
    });
    expect(
      rows.map((r) => [r.position, r.points, r.pointsDeducted, r.recentForm.join('')]),
    ).toEqual([
      [1, 13, 0, 'WWDWW'],
      [2, 5, 9, 'LWDDD'],
    ]);
  });
});
