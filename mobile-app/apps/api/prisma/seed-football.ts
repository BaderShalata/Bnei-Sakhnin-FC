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
 * Ligat ha'Al clubs referenced below. The first eleven are real 2026/27 top-flight clubs
 * (the league has fourteen; the three not listed do not appear in the matches seeded
 * here); the last five played 2025/26 and are needed for that season's final table.
 * Slugs are stable, so `upsert` updates the existing row rather than adding a second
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

  // 2025/26 clubs that are not in the 2026/27 league (relegated, or simply not appearing
  // in the fixtures above). They exist so last season's final table can list all fourteen
  // of last season's clubs, which is the table the app shows until 2026/27 kicks off.
  {
    slug: 'hapoel-tel-aviv',
    isClub: false,
    ar: ['هبوعيل تل أبيب', 'هـ. تل أبيب'],
    he: ['הפועל תל אביב', 'הפועל ת"א'],
    en: ['Hapoel Tel Aviv', 'H. Tel Aviv'],
  },
  {
    slug: 'hapoel-petah-tikva',
    isClub: false,
    ar: ['هبوعيل بيتح تكفا', 'هـ. بيتح تكفا'],
    he: ['הפועל פתח תקווה', 'הפועל פ"ת'],
    en: ['Hapoel Petah Tikva', 'H. Petah Tikva'],
  },
  {
    slug: 'ironi-tiberias',
    isClub: false,
    ar: ['عيروني طبريا', 'طبريا'],
    he: ['עירוני טבריה', 'טבריה'],
    en: ['Ironi Tiberias', 'Tiberias'],
  },
  {
    slug: 'fc-ashdod',
    isClub: false,
    ar: ['مـ.ر. أشدود', 'أشدود'],
    he: ['מ.ס. אשדוד', 'אשדוד'],
    en: ['FC Ashdod', 'Ashdod'],
  },
  {
    slug: 'maccabi-bnei-reineh',
    isClub: false,
    ar: ['مكابي أبناء الرينة', 'الرينة'],
    he: ['מכבי בני ריינה', 'ריינה'],
    en: ['Maccabi Bnei Reineh', 'Bnei Reineh'],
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
  // stayed up; Ashdod and Bnei Reineh went down. These are the season's last FIVE
  // matches, all in the relegation round — five exactly, because five is the length of
  // the form guide, so the club's form strip is backed by a real result at every slot.
  // Each score is cross-checked against two sources.
  //
  //   https://en.wikipedia.org/wiki/2025%E2%80%9326_Israeli_Premier_League
  //   https://www.besoccer.com/team/matches/ihoud-bnei-sakhnin-fc
  // ---------------------------------------------------------------------------------
  {
    // Sakhnin 1–1 Ashdod: Mostafa Yosef for Sakhnin, Nehoray Dabush equalised.
    //   https://www.mykhel.com/football/israeli-ligat-haal-bnei-sakhnin-vs-ashdod-match-2633529/
    season: '2025/26',
    home: 'bnei-sakhnin',
    away: 'fc-ashdod',
    at: at('2026-04-28'),
    status: 'finished' as const,
    hs: 1,
    as: 1,
    venue: 'Doha Stadium',
    round: 'Relegation Round',
  },
  {
    // Sakhnin 0–2 Bnei Reineh.
    //   https://www.365scores.com/football/match/premier-league-42/bnei-sakhnin-maccabi-bnei-reineh-561-45617-42
    season: '2025/26',
    home: 'bnei-sakhnin',
    away: 'maccabi-bnei-reineh',
    at: at('2026-05-04'),
    status: 'finished' as const,
    hs: 0,
    as: 2,
    venue: 'Doha Stadium',
    round: 'Relegation Round',
  },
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
        venueName: match.venue,
        round: match.round,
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
  await seedTotoCup(teamIds);
  await seedFinalTable2025_26();
  await seedStandings();
  console.log('Done.');
}

/**
 * The Toto Cup — the league cup's group stage fills the August gap between the fixture
 * list being published and the league kicking off, which is exactly the gap this seed is
 * run in. Both matches are real:
 *
 *   - 4 Aug 2026, away at Ironi Kiryat Shmona, lost 0–1 (18:45 kick-off).
 *     https://footywow.com/fixtures/1557945-ironi-kiryat-shmona-vs-bnei-sakhnin/
 *   - 8 Aug 2026, home to Maccabi Haifa at the Doha Stadium, 20:30.
 *     https://www.sport5.co.il/articles.aspx?FolderID=282&docID=555663
 *
 * A separate competition, so the league table never counts a cup match.
 */
async function seedTotoCup(teamIds: Map<string, string>): Promise<void> {
  const competition = await prisma.competition.upsert({
    where: { slug: 'toto-cup' },
    update: {},
    create: { id: randomUUID(), slug: 'toto-cup' },
  });
  for (const [locale, name] of [
    ['ar', 'كأس التوتو'],
    ['he', 'גביע הטוטו'],
    ['en', 'Toto Cup'],
  ] as const) {
    await prisma.competitionTranslation.upsert({
      where: { competitionId_locale: { competitionId: competition.id, locale } },
      update: { name },
      create: { competitionId: competition.id, locale, name },
    });
  }

  const season = await prisma.season.upsert({
    where: { competitionId_label: { competitionId: competition.id, label: '2026/27' } },
    update: {},
    create: {
      id: randomUUID(),
      competitionId: competition.id,
      label: '2026/27',
      isCurrent: false,
    },
  });

  const cupMatches = [
    {
      home: 'ironi-kiryat-shmona',
      away: 'bnei-sakhnin',
      // 18:45 IDT.
      at: new Date('2026-08-04T15:45:00.000Z'),
      status: 'finished' as const,
      hs: 1,
      as: 0,
      venue: 'Kiryat Shmona Municipal Stadium',
      round: 'Group A',
    },
    {
      home: 'bnei-sakhnin',
      away: 'maccabi-haifa',
      // 20:30 IDT.
      at: new Date('2026-08-08T17:30:00.000Z'),
      status: 'scheduled' as const,
      venue: 'Doha Stadium',
      round: 'Group A',
    },
  ];

  for (const match of cupMatches) {
    const externalRef = `seed:toto:${match.home}:${match.away}`;
    await prisma.match.upsert({
      where: { externalRef },
      update: {
        kickoffAt: match.at,
        status: match.status,
        homeScore: 'hs' in match ? match.hs : null,
        awayScore: 'as' in match ? match.as : null,
        venueName: match.venue,
        round: match.round,
      },
      create: {
        id: randomUUID(),
        externalRef,
        seasonId: season.id,
        homeTeamId: teamIds.get(match.home)!,
        awayTeamId: teamIds.get(match.away)!,
        kickoffAt: match.at,
        status: match.status,
        homeScore: 'hs' in match ? match.hs : null,
        awayScore: 'as' in match ? match.as : null,
        venueName: match.venue,
        round: match.round,
      },
    });
  }
  console.log(`  ${cupMatches.length} Toto Cup matches`);
}

/**
 * The 2025/26 final table — the league's official closing figures for all fourteen clubs.
 *
 * Entered from the record rather than generated, which looks like a return to the
 * hand-written table this file deleted, but is the opposite of it: these are not invented
 * numbers beside the matches, they are the season's published result, and generating them
 * is impossible because the database holds five of Sakhnin's 33 matches and at most one of
 * anyone else's. The one column that CAN be generated still is — the form guide comes from
 * the seeded results, so the app can never show a form letter that disagrees with the
 * results page one tap away.
 *
 * Order is the published final order (championship round played 36, relegation round 33).
 * Points are computed as 3W + D minus the deduction the league actually applied — Hapoel
 * Tel Aviv −2 (crowd trouble at the Tel Aviv derby), Ironi Tiberias −8 — so the stored
 * points can never disagree with the W/D/L beside them.
 *
 *   https://en.wikipedia.org/wiki/2025%E2%80%9326_Israeli_Premier_League
 *   (final tables; the article sources them to Soccerway and is marked complete)
 */
const FINAL_TABLE_2025_26: {
  slug: string;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  deducted?: number;
}[] = [
  { slug: 'hapoel-beer-sheva', won: 24, drawn: 7, lost: 5, gf: 79, ga: 38 },
  { slug: 'beitar-jerusalem', won: 22, drawn: 10, lost: 4, gf: 78, ga: 40 },
  { slug: 'maccabi-tel-aviv', won: 19, drawn: 9, lost: 8, gf: 72, ga: 46 },
  { slug: 'hapoel-tel-aviv', won: 18, drawn: 8, lost: 10, gf: 55, ga: 35, deducted: 2 },
  { slug: 'maccabi-haifa', won: 15, drawn: 10, lost: 11, gf: 66, ga: 47 },
  { slug: 'hapoel-petah-tikva', won: 9, drawn: 13, lost: 14, gf: 48, ga: 57 },
  { slug: 'maccabi-netanya', won: 14, drawn: 6, lost: 13, gf: 59, ga: 63 },
  { slug: 'ironi-kiryat-shmona', won: 11, drawn: 7, lost: 15, gf: 50, ga: 53 },
  { slug: 'ironi-tiberias', won: 12, drawn: 8, lost: 13, gf: 45, ga: 56, deducted: 8 },
  { slug: 'hapoel-haifa', won: 8, drawn: 10, lost: 15, gf: 39, ga: 51 },
  { slug: 'bnei-sakhnin', won: 8, drawn: 10, lost: 15, gf: 28, ga: 49 },
  { slug: 'hapoel-jerusalem', won: 7, drawn: 10, lost: 16, gf: 26, ga: 43 },
  { slug: 'fc-ashdod', won: 6, drawn: 10, lost: 17, gf: 38, ga: 62 },
  { slug: 'maccabi-bnei-reineh', won: 6, drawn: 4, lost: 23, gf: 26, ga: 69 },
];

async function seedFinalTable2025_26(): Promise<void> {
  const season = await prisma.season.findFirst({ where: { label: '2025/26' } });
  if (!season) return;

  const teams = await prisma.team.findMany({ select: { id: true, slug: true } });
  const teamIdBySlug = new Map(teams.map((t) => [t.slug, t.id]));

  const finished = await prisma.match.findMany({
    where: { status: 'finished', seasonId: season.id },
    orderBy: { kickoffAt: 'desc' },
    select: { homeTeamId: true, awayTeamId: true, homeScore: true, awayScore: true },
  });

  for (const [index, row] of FINAL_TABLE_2025_26.entries()) {
    const teamId = teamIdBySlug.get(row.slug);
    if (!teamId) throw new Error(`Final table references unseeded team: ${row.slug}`);

    // Only as deep as the results this database holds — five for Sakhnin, one or none for
    // everyone else. Short is honest; a full strip invented for a club whose matches are
    // not here is the drift the standings tests exist to catch.
    const recentForm = finished
      .filter((m) => m.homeTeamId === teamId || m.awayTeamId === teamId)
      .slice(0, 5)
      .map((m) => {
        const home = m.homeTeamId === teamId;
        const ours = (home ? m.homeScore : m.awayScore) ?? 0;
        const theirs = (home ? m.awayScore : m.homeScore) ?? 0;
        return ours > theirs ? 'W' : ours === theirs ? 'D' : 'L';
      });

    const deducted = row.deducted ?? 0;
    const fields = {
      position: index + 1,
      played: row.won + row.drawn + row.lost,
      won: row.won,
      drawn: row.drawn,
      lost: row.lost,
      goalsFor: row.gf,
      goalsAgainst: row.ga,
      points: row.won * 3 + row.drawn - deducted,
      pointsDeducted: deducted,
      recentForm,
    };
    await prisma.standingRow.upsert({
      where: { seasonId_teamId: { seasonId: season.id, teamId } },
      update: fields,
      create: { id: randomUUID(), seasonId: season.id, teamId, ...fields },
    });
  }
  console.log(`  ${FINAL_TABLE_2025_26.length} final-table rows (2025/26)`);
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
