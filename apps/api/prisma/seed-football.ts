/**
 * Development fixtures — REAL Bnei Sakhnin data, not placeholders.
 *
 * This file used to hold invented opponents and a made-up fixture list. It was replaced
 * with the club's actual matches, because a demo that shows a supporter a scoreline that
 * never happened is worse than a demo with no scoreline at all.
 *
 * Every match below is sourced. Where a detail could not be sourced it is marked, and
 * nothing is filled in by guesswork. See the notes on each block.
 *
 * Real data still arrives from the fixtures provider in production; this exists so the app
 * has something truthful to render before that feed is wired up.
 *
 *   npm run db:seed-football -w @sakhnin/api
 */
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';

const prisma = new PrismaClient();

/**
 * Ligat ha'Al clubs referenced below. All eleven are real 2026/27 top-flight clubs; the
 * league has fourteen, and the three not listed simply do not appear in the matches seeded
 * here. Slugs are stable, so `upsert` updates the existing row rather than adding a second
 * copy of a club that is already in the database.
 *
 * 2026/27 club list: https://www.transfermarkt.us/ligat-haal/startseite/wettbewerb/ISR1
 */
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
  {
    slug: 'maccabi-netanya',
    isClub: false,
    ar: ['مكابي نتانيا', 'نتانيا'],
    he: ['מכבי נתניה', 'נתניה'],
    en: ['Maccabi Netanya', 'Netanya'],
  },
  {
    slug: 'maccabi-petah-tikva',
    isClub: false,
    ar: ['مكابي بيتح تكفا', 'م. بيتح تكفا'],
    he: ['מכבי פתח תקווה', 'מכבי פ"ת'],
    en: ['Maccabi Petah Tikva', 'M. Petah Tikva'],
  },
  {
    slug: 'hapoel-jerusalem',
    isClub: false,
    ar: ['هبوعيل القدس', 'هـ. القدس'],
    he: ['הפועל ירושלים', 'ה. ירושלים'],
    en: ['Hapoel Jerusalem', 'H. Jerusalem'],
  },
  {
    slug: 'ironi-kiryat-shmona',
    isClub: false,
    ar: ['عيروني كريات شمونه', 'كريات شمونه'],
    he: ['עירוני קרית שמונה', 'ק"ש'],
    en: ['Ironi Kiryat Shmona', 'Kiryat Shmona'],
  },
  {
    slug: 'hapoel-ramat-gan',
    isClub: false,
    ar: ['هبوعيل رمات غان جفعاتايم', 'رمات غان'],
    he: ['הפועל רמת גן גבעתיים', 'הפועל ר"ג'],
    en: ['Hapoel Ramat Gan Givatayim', 'Ramat Gan'],
  },
];

/**
 * The seed spans two seasons, because reality does. It is currently the summer break:
 * 2025/26 finished on 18 May 2026 and 2026/27 does not kick off until 22 August 2026.
 * Putting last season's results under a "2026/27" label would be precisely the kind of
 * quietly-wrong data this rewrite exists to remove.
 */
const SEASONS = {
  '2025/26': { isCurrent: false },
  '2026/27': { isCurrent: true },
} as const;

type SeasonLabel = keyof typeof SEASONS;

/**
 * Kick-off *times* are the one thing here that is not sourced.
 *
 * The IFA fixture list publishes dates; exact kick-off times are confirmed a few weeks
 * before each round and were not available for any of the 2026/27 fixtures below. Rather
 * than invent a different plausible time for each match, every match uses the league's
 * standard evening slot, so the placeholder is obvious and uniform rather than disguised
 * as knowledge. The dates, opponents, venues and scores are all real.
 */
const KICKOFF_UTC = 'T17:00:00.000Z'; // 20:00 in Sakhnin (IDT, UTC+3).
const at = (isoDate: string) => new Date(`${isoDate}${KICKOFF_UTC}`);

const MATCHES: {
  season: SeasonLabel;
  home: string;
  away: string;
  at: Date;
  status: 'finished' | 'scheduled';
  hs?: number;
  as?: number;
  venue: string;
  round: string;
}[] = [
  // ---------------------------------------------------------------------------------
  // 2025/26 — real results. Sakhnin finished 11th overall (P33 W8 D10 L15, 34 pts) and
  // stayed up; Ashdod and Bnei Reineh went down. These are the season's closing matches,
  // all played in the relegation round. Each score is cross-checked against two sources.
  //
  //   https://en.wikipedia.org/wiki/2025%E2%80%9326_Israeli_Premier_League
  //   https://www.besoccer.com/team/matches/ihoud-bnei-sakhnin-fc
  // ---------------------------------------------------------------------------------
  {
    // Hapoel Jerusalem 1–0 Sakhnin, Matan Hozez 29'.
    //   https://sportsrabbi.com/en/hapoel-jerusalem-blanks-sakhnin-tiberias-downs-netanya-in-thriller-hapoel-haifa-wins-reineh-relegated/
    season: '2025/26',
    home: 'hapoel-jerusalem',
    away: 'bnei-sakhnin',
    at: at('2026-05-10'),
    status: 'finished' as const,
    hs: 1,
    as: 0,
    venue: 'Teddy Stadium',
    round: 'Relegation Round',
  },
  {
    // Sakhnin 0–4 Kiryat Shmona: Halabi 25', Ugarriza 45+6' pen, Mordechai 49', Shnaper 70'.
    //   https://www.futbol24.com/match/2026/05/13/national/Israel/Premier-League/2025-2026/Bnei-Sakhnin/vs/Ironi-KShmona
    season: '2025/26',
    home: 'bnei-sakhnin',
    away: 'ironi-kiryat-shmona',
    at: at('2026-05-13'),
    status: 'finished' as const,
    hs: 0,
    as: 4,
    venue: 'Doha Stadium',
    round: 'Relegation Round',
  },
  {
    // Final matchday of 2025/26. Hapoel Haifa 3–0 Sakhnin.
    //   https://www.sportytrader.com/en/results-live/hapoel-haifa-bnei-sakhnin-8448135/
    season: '2025/26',
    home: 'hapoel-haifa',
    away: 'bnei-sakhnin',
    at: at('2026-05-18'),
    status: 'finished' as const,
    hs: 3,
    as: 0,
    venue: 'Sammy Ofer Stadium',
    round: 'Relegation Round',
  },

  // ---------------------------------------------------------------------------------
  // 2026/27 — real fixtures. The IFA fixture list was published in July 2026; rounds 1–6
  // are reproduced here. Every pairing below appears identically in at least three of:
  //
  //   Sport5   https://www.sport5.co.il/articles.aspx?FolderID=64&docID=547932
  //   Sport1   https://sport1.maariv.co.il/israeli-soccer/ligat-haal/article/1875649/
  //   365scores https://www.365scores.com/he/football/league/premier-league-42/matches
  //   BeSoccer https://www.besoccer.com/team/matches/ihoud-bnei-sakhnin-fc
  //
  // Home games are at Doha Stadium, Sakhnin's own ground.
  //   https://en.wikipedia.org/wiki/Doha_Stadium
  // ---------------------------------------------------------------------------------
  {
    season: '2026/27',
    home: 'maccabi-netanya',
    away: 'bnei-sakhnin',
    at: at('2026-08-22'),
    status: 'scheduled' as const,
    venue: 'Netanya Stadium',
    round: 'Round 1',
  },
  {
    season: '2026/27',
    home: 'bnei-sakhnin',
    away: 'maccabi-petah-tikva',
    at: at('2026-08-29'),
    status: 'scheduled' as const,
    venue: 'Doha Stadium',
    round: 'Round 2',
  },
  {
    season: '2026/27',
    home: 'bnei-sakhnin',
    away: 'beitar-jerusalem',
    at: at('2026-09-05'),
    status: 'scheduled' as const,
    venue: 'Doha Stadium',
    round: 'Round 3',
  },
  {
    // A Monday, unlike the rest — the round straddles Rosh Hashanah.
    season: '2026/27',
    home: 'hapoel-haifa',
    away: 'bnei-sakhnin',
    at: at('2026-09-14'),
    status: 'scheduled' as const,
    venue: 'Sammy Ofer Stadium',
    round: 'Round 4',
  },
  {
    season: '2026/27',
    home: 'bnei-sakhnin',
    away: 'hapoel-ramat-gan',
    at: at('2026-09-19'),
    status: 'scheduled' as const,
    venue: 'Doha Stadium',
    round: 'Round 5',
  },
  {
    season: '2026/27',
    home: 'maccabi-tel-aviv',
    away: 'bnei-sakhnin',
    at: at('2026-10-10'),
    status: 'scheduled' as const,
    venue: 'Bloomfield Stadium',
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

  const seasonIds = new Map<string, string>();
  for (const [label, { isCurrent }] of Object.entries(SEASONS)) {
    const row = await prisma.season.upsert({
      where: { competitionId_label: { competitionId: competition.id, label } },
      update: { isCurrent },
      create: {
        id: randomUUID(),
        competitionId: competition.id,
        label,
        isCurrent,
      },
    });
    seasonIds.set(label, row.id);
  }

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
        seasonId: seasonIds.get(match.season)!,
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
 * The padding that used to sit here — an invented run of older results per team, so the
 * table looked lived-in — has been deleted along with the invented fixtures. The current
 * season is 2026/27 and it has not kicked off, so the honest table on 31 July 2026 is
 * every club on nil. An empty table is a smaller lie than a full one.
 *
 * The same reasoning fixed the match timeline earlier: goals are generated FROM the
 * recorded score rather than typed alongside it, so the two cannot disagree.
 *
 * NOTE: the table is now scoped to the current season's own matches. It previously counted
 * every finished match in the database, which was harmless while only one season existed
 * and would have quietly folded last season's results into this season's table now that
 * two do.
 */
export async function seedStandings(): Promise<void> {
  const prisma2 = new PrismaClient();
  try {
    const season = await prisma2.season.findFirst({ where: { isCurrent: true } });
    if (!season) return;

    const teams = await prisma2.team.findMany({ select: { id: true, slug: true } });
    const finished = await prisma2.match.findMany({
      where: { status: 'finished', seasonId: season.id },
      orderBy: { kickoffAt: 'asc' },
      select: {
        homeTeamId: true,
        awayTeamId: true,
        homeScore: true,
        awayScore: true,
      },
    });

    const rows = teams.map((team) => {
      // Real results only, oldest first.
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

      const outcomes = real.map((r) => r.outcome);

      return {
        team,
        won: outcomes.filter((o) => o === 'W').length,
        drawn: outcomes.filter((o) => o === 'D').length,
        lost: outcomes.filter((o) => o === 'L').length,
        goalsFor: real.reduce((n, r) => n + r.gf, 0),
        goalsAgainst: real.reduce((n, r) => n + r.ga, 0),
        // Newest first, capped at five, as the column expects.
        recentForm: outcomes.slice(-5).reverse(),
      };
    });

    const table = rows
      .map((r) => ({ ...r, points: r.won * 3 + r.drawn, played: r.won + r.drawn + r.lost }))
      // Points, then goal difference, then goals scored — the league's own order, so the
      // positions are not simply the order the teams were seeded in. Slug last, so a
      // not-yet-started season (every club on nil) still orders the same way every run
      // instead of drifting with whatever order the rows came back in.
      .sort(
        (a, b) =>
          b.points - a.points ||
          b.goalsFor - b.goalsAgainst - (a.goalsFor - a.goalsAgainst) ||
          b.goalsFor - a.goalsFor ||
          a.team.slug.localeCompare(b.team.slug),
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
