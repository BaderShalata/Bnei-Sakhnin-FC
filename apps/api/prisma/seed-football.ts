/**
 * Development fixtures.
 *
 * Placeholder opponents and a plausible fixture list (DATABASE_ERD.md §14). Real data
 * arrives from the fixtures provider; this exists so the app has something to render and
 * so the next-match countdown can be seen working.
 *
 *   npm run db:seed-football -w @sakhnin/api
 */
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';

const prisma = new PrismaClient();

const TEAMS = [
  {
    slug: 'bnei-sakhnin',
    isClub: true,
    ar: ['بني سخنين', 'سخنين'],
    he: ['בני סכנין', 'סכנין'],
    en: ['Bnei Sakhnin', 'Sakhnin'],
  },
  {
    slug: 'maccabi-haifa',
    isClub: false,
    ar: ['مكابي حيفا', 'حيفا'],
    he: ['מכבי חיפה', 'חיפה'],
    en: ['Maccabi Haifa', 'Haifa'],
  },
  {
    slug: 'hapoel-beer-sheva',
    isClub: false,
    ar: ['هبوعيل بئر السبع', 'بئر السبع'],
    he: ['הפועל באר שבע', 'ב"ש'],
    en: ['Hapoel Beer Sheva', 'Beer Sheva'],
  },
  {
    slug: 'maccabi-tel-aviv',
    isClub: false,
    ar: ['مكابي تل أبيب', 'تل أبيب'],
    he: ['מכבי תל אביב', 'ת"א'],
    en: ['Maccabi Tel Aviv', 'Tel Aviv'],
  },
  {
    slug: 'beitar-jerusalem',
    isClub: false,
    ar: ['بيتار القدس', 'بيتار'],
    he: ['בית"ר ירושלים', 'בית"ר'],
    en: ['Beitar Jerusalem', 'Beitar'],
  },
  {
    slug: 'hapoel-haifa',
    isClub: false,
    ar: ['هبوعيل حيفا', 'هـ. حيفا'],
    he: ['הפועל חיפה', 'ה. חיפה'],
    en: ['Hapoel Haifa', 'H. Haifa'],
  },
];

const hours = (h: number) => new Date(Date.now() + h * 60 * 60 * 1000);
const days = (d: number) => hours(d * 24);

/** Kick-off times are stored UTC; these are simply offsets from now so the fixture list
 *  always straddles the present moment however long after seeding it is viewed. */
const MATCHES = [
  {
    home: 'maccabi-haifa',
    away: 'bnei-sakhnin',
    at: days(-12),
    status: 'finished' as const,
    hs: 1,
    as: 2,
    venue: 'Sammy Ofer Stadium',
    round: 'Round 1',
  },
  {
    home: 'bnei-sakhnin',
    away: 'beitar-jerusalem',
    at: days(-6),
    status: 'finished' as const,
    hs: 3,
    as: 1,
    venue: 'Doha Stadium',
    round: 'Round 2',
  },
  {
    home: 'hapoel-haifa',
    away: 'bnei-sakhnin',
    at: days(-2),
    status: 'finished' as const,
    hs: 0,
    as: 0,
    venue: 'Sammy Ofer Stadium',
    round: 'Round 3',
  },
  // Deliberately close, so the countdown shows hours rather than a flat number of days.
  {
    home: 'bnei-sakhnin',
    away: 'maccabi-tel-aviv',
    at: hours(30),
    status: 'scheduled' as const,
    venue: 'Doha Stadium',
    round: 'Round 4',
  },
  {
    home: 'hapoel-beer-sheva',
    away: 'bnei-sakhnin',
    at: days(8),
    status: 'scheduled' as const,
    venue: 'Turner Stadium',
    round: 'Round 5',
  },
  {
    home: 'bnei-sakhnin',
    away: 'hapoel-haifa',
    at: days(15),
    status: 'scheduled' as const,
    venue: 'Doha Stadium',
    round: 'Round 6',
  },
];

async function main(): Promise<void> {
  console.log('Seeding development fixtures…');

  const competition = await prisma.competition.upsert({
    where: { slug: 'israeli-premier-league' },
    update: {},
    create: { id: randomUUID(), slug: 'israeli-premier-league' },
  });
  for (const [locale, name] of [
    ['ar', 'الدوري الإسرائيلي الممتاز'],
    ['he', 'ליגת העל'],
    ['en', 'Israeli Premier League'],
  ] as const) {
    await prisma.competitionTranslation.upsert({
      where: { competitionId_locale: { competitionId: competition.id, locale } },
      update: { name },
      create: { competitionId: competition.id, locale, name },
    });
  }

  const season = await prisma.season.upsert({
    where: { competitionId_label: { competitionId: competition.id, label: '2026/27' } },
    update: { isCurrent: true },
    create: {
      id: randomUUID(),
      competitionId: competition.id,
      label: '2026/27',
      isCurrent: true,
    },
  });

  const teamIds = new Map<string, string>();
  for (const team of TEAMS) {
    const row = await prisma.team.upsert({
      where: { slug: team.slug },
      update: { isClub: team.isClub },
      create: { id: randomUUID(), slug: team.slug, isClub: team.isClub },
    });
    teamIds.set(team.slug, row.id);
    for (const locale of ['ar', 'he', 'en'] as const) {
      const [name, shortName] = team[locale];
      await prisma.teamTranslation.upsert({
        where: { teamId_locale: { teamId: row.id, locale } },
        update: { name: name!, shortName: shortName! },
        create: { teamId: row.id, locale, name: name!, shortName: shortName! },
      });
    }
  }
  console.log(`  ${TEAMS.length} teams`);

  for (const match of MATCHES) {
    const externalRef = `seed:${match.home}:${match.away}:${match.round}`;
    await prisma.match.upsert({
      where: { externalRef },
      update: {
        kickoffAt: match.at,
        status: match.status,
        homeScore: match.hs ?? null,
        awayScore: match.as ?? null,
      },
      create: {
        id: randomUUID(),
        externalRef,
        seasonId: season.id,
        homeTeamId: teamIds.get(match.home)!,
        awayTeamId: teamIds.get(match.away)!,
        kickoffAt: match.at,
        status: match.status,
        homeScore: match.hs ?? null,
        awayScore: match.as ?? null,
        venueName: match.venue,
        round: match.round,
      },
    });
  }
  console.log(`  ${MATCHES.length} matches`);
  await seedStandings();
  console.log('Done.');
}

main()
  .catch((e: unknown) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());

/**
 * Standings.
 *
 * **Generated from the seeded results, not hand-written beside them.**
 *
 * The figures used to be typed out by hand and were arithmetically consistent — played
 * equalled wins plus draws plus losses, points equalled 3W+D. They were not consistent with
 * the matches: Maccabi Haifa's table row said unbeaten with a win as its most recent form
 * entry, while the results page one tap away showed them losing 1–2 to Sakhnin. A supporter
 * who reads both is being told two different things by the same app.
 *
 * So the known results come from the match rows, and only the older part of the season —
 * which this database does not hold — is invented. That older part is padding, and it is
 * labelled as such, but it can never contradict anything visible because there is nothing
 * visible to contradict.
 *
 * The same reasoning fixed the match timeline earlier: goals are generated FROM the
 * recorded score rather than typed alongside it, so the two cannot disagree.
 */

/** Older results this database does not hold, per team, oldest first. Padding only. */
const INVENTED_HISTORY: Record<string, ('W' | 'D' | 'L')[]> = {
  'maccabi-haifa': ['W', 'W', 'D', 'W', 'W'],
  'bnei-sakhnin': ['W', 'L', 'W', 'W'],
  'maccabi-tel-aviv': ['L', 'D', 'W', 'D', 'W', 'W'],
  'hapoel-beer-sheva': ['W', 'D', 'W', 'W', 'L', 'L'],
  'beitar-jerusalem': ['D', 'W', 'L', 'D', 'L', 'W'],
  'hapoel-haifa': ['L', 'D', 'L', 'L', 'L'],
};

/** Goals for the invented part, chosen so the totals stay plausible. */
const INVENTED_GOALS: Record<string, { gf: number; ga: number }> = {
  'maccabi-haifa': { gf: 12, ga: 3 },
  'bnei-sakhnin': { gf: 6, ga: 4 },
  'maccabi-tel-aviv': { gf: 10, ga: 7 },
  'hapoel-beer-sheva': { gf: 9, ga: 8 },
  'beitar-jerusalem': { gf: 6, ga: 10 },
  'hapoel-haifa': { gf: 3, ga: 17 },
};

export async function seedStandings(): Promise<void> {
  const prisma2 = new PrismaClient();
  try {
    const season = await prisma2.season.findFirst({ where: { isCurrent: true } });
    if (!season) return;

    const teams = await prisma2.team.findMany({ select: { id: true, slug: true } });
    const finished = await prisma2.match.findMany({
      where: { status: 'finished' },
      orderBy: { kickoffAt: 'asc' },
      select: {
        homeTeamId: true,
        awayTeamId: true,
        homeScore: true,
        awayScore: true,
      },
    });

    const rows = teams.map((team) => {
      // Real results, oldest first, so the invented history can simply precede them.
      const real = finished
        .filter((m) => m.homeTeamId === team.id || m.awayTeamId === team.id)
        .map((m) => {
          const home = m.homeTeamId === team.id;
          const ours = (home ? m.homeScore : m.awayScore) ?? 0;
          const theirs = (home ? m.awayScore : m.homeScore) ?? 0;
          return {
            outcome:
              ours > theirs
                ? ('W' as const)
                : ours === theirs
                  ? ('D' as const)
                  : ('L' as const),
            gf: ours,
            ga: theirs,
          };
        });

      const invented = INVENTED_HISTORY[team.slug] ?? [];
      const inventedGoals = INVENTED_GOALS[team.slug] ?? { gf: 0, ga: 0 };
      const outcomes = [...invented, ...real.map((r) => r.outcome)];

      return {
        team,
        won: outcomes.filter((o) => o === 'W').length,
        drawn: outcomes.filter((o) => o === 'D').length,
        lost: outcomes.filter((o) => o === 'L').length,
        goalsFor: inventedGoals.gf + real.reduce((n, r) => n + r.gf, 0),
        goalsAgainst: inventedGoals.ga + real.reduce((n, r) => n + r.ga, 0),
        // Newest first, capped at five, as the column expects.
        recentForm: outcomes.slice(-5).reverse(),
      };
    });

    const table = rows
      .map((r) => ({ ...r, points: r.won * 3 + r.drawn, played: r.won + r.drawn + r.lost }))
      // Points, then goal difference, then goals scored — the league's own order, so the
      // positions are not simply the order the teams were seeded in.
      .sort(
        (a, b) =>
          b.points - a.points ||
          b.goalsFor - b.goalsAgainst - (a.goalsFor - a.goalsAgainst) ||
          b.goalsFor - a.goalsFor,
      );

    let position = 1;
    for (const row of table) {
      await prisma2.standingRow.upsert({
        where: { seasonId_teamId: { seasonId: season.id, teamId: row.team.id } },
        update: {
          position,
          played: row.played,
          won: row.won,
          drawn: row.drawn,
          lost: row.lost,
          goalsFor: row.goalsFor,
          goalsAgainst: row.goalsAgainst,
          points: row.points,
          recentForm: row.recentForm,
        },
        create: {
          id: randomUUID(),
          seasonId: season.id,
          teamId: row.team.id,
          position,
          played: row.played,
          won: row.won,
          drawn: row.drawn,
          lost: row.lost,
          goalsFor: row.goalsFor,
          goalsAgainst: row.goalsAgainst,
          points: row.points,
          recentForm: row.recentForm,
        },
      });
      position += 1;
    }
    console.log(`  ${table.length} standings rows`);
  } finally {
    await prisma2.$disconnect();
  }
}
