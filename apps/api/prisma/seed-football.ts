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
  { slug: 'bnei-sakhnin', isClub: true, ar: ['بني سخنين', 'سخنين'], he: ['בני סכנין', 'סכנין'], en: ['Bnei Sakhnin', 'Sakhnin'] },
  { slug: 'maccabi-haifa', isClub: false, ar: ['مكابي حيفا', 'حيفا'], he: ['מכבי חיפה', 'חיפה'], en: ['Maccabi Haifa', 'Haifa'] },
  { slug: 'hapoel-beer-sheva', isClub: false, ar: ['هبوعيل بئر السبع', 'بئر السبع'], he: ['הפועל באר שבע', 'ב"ש'], en: ['Hapoel Beer Sheva', 'Beer Sheva'] },
  { slug: 'maccabi-tel-aviv', isClub: false, ar: ['مكابي تل أبيب', 'تل أبيب'], he: ['מכבי תל אביב', 'ת"א'], en: ['Maccabi Tel Aviv', 'Tel Aviv'] },
  { slug: 'beitar-jerusalem', isClub: false, ar: ['بيتار القدس', 'بيتار'], he: ['בית"ר ירושלים', 'בית"ר'], en: ['Beitar Jerusalem', 'Beitar'] },
  { slug: 'hapoel-haifa', isClub: false, ar: ['هبوعيل حيفا', 'هـ. حيفا'], he: ['הפועל חיפה', 'ה. חיפה'], en: ['Hapoel Haifa', 'H. Haifa'] },
];

const hours = (h: number) => new Date(Date.now() + h * 60 * 60 * 1000);
const days = (d: number) => hours(d * 24);

/** Kick-off times are stored UTC; these are simply offsets from now so the fixture list
 *  always straddles the present moment however long after seeding it is viewed. */
const MATCHES = [
  { home: 'maccabi-haifa', away: 'bnei-sakhnin', at: days(-12), status: 'finished' as const, hs: 1, as: 2, venue: 'Sammy Ofer Stadium', round: 'Round 1' },
  { home: 'bnei-sakhnin', away: 'beitar-jerusalem', at: days(-6), status: 'finished' as const, hs: 3, as: 1, venue: 'Doha Stadium', round: 'Round 2' },
  { home: 'hapoel-haifa', away: 'bnei-sakhnin', at: days(-2), status: 'finished' as const, hs: 0, as: 0, venue: 'Sammy Ofer Stadium', round: 'Round 3' },
  // Deliberately close, so the countdown shows hours rather than a flat number of days.
  { home: 'bnei-sakhnin', away: 'maccabi-tel-aviv', at: hours(30), status: 'scheduled' as const, venue: 'Doha Stadium', round: 'Round 4' },
  { home: 'hapoel-beer-sheva', away: 'bnei-sakhnin', at: days(8), status: 'scheduled' as const, venue: 'Turner Stadium', round: 'Round 5' },
  { home: 'bnei-sakhnin', away: 'hapoel-haifa', at: days(15), status: 'scheduled' as const, venue: 'Doha Stadium', round: 'Round 6' },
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
    create: { id: randomUUID(), competitionId: competition.id, label: '2026/27', isCurrent: true },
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
 * Appended to the football seed so the table always matches the teams above it. Figures are
 * arithmetically consistent — played equals wins plus draws plus losses, points equal
 * 3W+D — because a table that does not add up is the first thing a supporter notices.
 */
export async function seedStandings(): Promise<void> {
  const prisma2 = new PrismaClient();
  try {
    const season = await prisma2.season.findFirst({ where: { isCurrent: true } });
    if (!season) return;

    const teams = await prisma2.team.findMany({ select: { id: true, slug: true } });
    const table = [
      { slug: 'maccabi-haifa', w: 5, d: 1, l: 0, gf: 14, ga: 4, form: ['W', 'W', 'D', 'W', 'W'] },
      { slug: 'bnei-sakhnin', w: 4, d: 1, l: 1, gf: 11, ga: 6, form: ['D', 'W', 'W', 'L', 'W'] },
      { slug: 'maccabi-tel-aviv', w: 3, d: 2, l: 1, gf: 10, ga: 7, form: ['W', 'D', 'W', 'D', 'L'] },
      { slug: 'hapoel-beer-sheva', w: 3, d: 1, l: 2, gf: 9, ga: 8, form: ['L', 'W', 'W', 'D', 'W'] },
      { slug: 'beitar-jerusalem', w: 1, d: 2, l: 3, gf: 6, ga: 10, form: ['L', 'D', 'L', 'W', 'D'] },
      { slug: 'hapoel-haifa', w: 0, d: 1, l: 5, gf: 3, ga: 18, form: ['L', 'L', 'L', 'D', 'L'] },
    ];

    let position = 1;
    for (const row of table) {
      const team = teams.find((t) => t.slug === row.slug);
      if (!team) continue;
      const played = row.w + row.d + row.l;
      const points = row.w * 3 + row.d;
      await prisma2.standingRow.upsert({
        where: { seasonId_teamId: { seasonId: season.id, teamId: team.id } },
        update: {
          position, played, won: row.w, drawn: row.d, lost: row.l,
          goalsFor: row.gf, goalsAgainst: row.ga, points, recentForm: row.form,
        },
        create: {
          id: randomUUID(), seasonId: season.id, teamId: team.id,
          position, played, won: row.w, drawn: row.d, lost: row.l,
          goalsFor: row.gf, goalsAgainst: row.ga, points, recentForm: row.form,
        },
      });
      position += 1;
    }
    console.log(`  ${table.length} standings rows`);
  } finally {
    await prisma2.$disconnect();
  }
}
