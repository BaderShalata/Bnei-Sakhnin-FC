/**
 * Development squad — the REAL Bnei Sakhnin 2026/27 first team, not placeholders.
 *
 * "Demo Player One" told a supporter nothing and told a reviewer only that the screen
 * renders. The names below are the squad as Transfermarkt lists it in August 2026 —
 * numbers, dates of birth, heights and nationalities included — with Arabic and Hebrew
 * spellings taken from the Israeli sports press where available and transliterated
 * carefully where not.
 *
 * Statistics are each player's 2025/26 league figures FOR SAKHNIN. Summer arrivals and
 * players who spent last season elsewhere start at nil rather than carrying another
 * club's numbers — the column reads as "with us", and Eyad Abu Abaid's 18 appearances
 * for Bnei Reineh are not Sakhnin appearances.
 *
 * Ali Gnameh is deliberately Arabic-only: a youth promotee the Hebrew press has not yet
 * written about is exactly how a translation gap arises in production, and this row keeps
 * the locale-fallback path on the squad screen exercised (DATABASE_ERD.md §14).
 *
 * Sources:
 *   https://www.transfermarkt.us/ihud-bnei-sachnin/kader/verein/4769/saison_id/2026/plus/1
 *   https://www.transfermarkt.us/ihud-bnei-sachnin/leistungsdaten/verein/4769/reldata/ISR1%262025/plus/1
 *   https://he.wikipedia.org/wiki/איחוד_בני_סכנין
 *   https://www.sport5.co.il/articles.aspx?FolderID=64&docID=534878 (Abukasis staff)
 *
 *   npm run db:seed-squad -w @sakhnin/api
 */
import { PrismaClient, type PlayerPosition, type StaffRole } from '@prisma/client';
import { randomUUID } from 'node:crypto';

const prisma = new PrismaClient();

interface Seed {
  slug: string;
  /** Null where Transfermarkt lists no number yet — several summer signings. */
  number: number | null;
  position: PlayerPosition;
  ar: [string, string];
  he: [string, string];
  en: [string, string];
  /** 2025/26 league, with Sakhnin only. */
  apps: number;
  goals: number;
  assists: number;
  nationality: string;
  /** ISO date, from Transfermarkt. */
  born: string;
  heightCm: number | null;
}

const PLAYERS: Seed[] = [
  // ---- Goalkeepers -------------------------------------------------------------------
  {
    // Signed summer 2026 from Petrolul Ploiești.
    slug: 'raul-balbarau',
    number: 1,
    position: 'goalkeeper',
    ar: ['راؤول بالباراو', 'بالباراو'],
    he: ['ראול בלבראו', 'בלבראו'],
    en: ['Raul Bălbărău', 'Bălbărău'],
    apps: 0,
    goals: 0,
    assists: 0,
    nationality: 'RO',
    born: '2001-04-07',
    heightCm: 188,
  },
  {
    slug: 'mohammed-abu-nil',
    number: 22,
    position: 'goalkeeper',
    ar: ['محمد أبو نيل', 'أبو نيل'],
    he: ['מוחמד אבו ניל', 'אבו ניל'],
    en: ['Mohammed Abu Nil', 'Abu Nil'],
    apps: 25,
    goals: 0,
    assists: 0,
    nationality: 'IL',
    born: '2001-05-03',
    heightCm: 188,
  },
  {
    slug: 'majid-suleiman',
    number: 32,
    position: 'goalkeeper',
    ar: ['مجد سليمان', 'سليمان'],
    he: ["מג'ד סלימאן", 'סלימאן'],
    en: ['Majid Suleiman', 'Suleiman'],
    apps: 0,
    goals: 0,
    assists: 0,
    nationality: 'IL',
    born: '2004-01-29',
    heightCm: null,
  },

  // ---- Defenders ---------------------------------------------------------------------
  {
    slug: 'maroun-gantus',
    number: 2,
    position: 'defender',
    ar: ['مارون غنطوس', 'غنطوس'],
    he: ['מארון גנטוס', 'גנטוס'],
    en: ['Maroun Gantus', 'Gantus'],
    apps: 23,
    goals: 0,
    assists: 2,
    nationality: 'IL',
    born: '1996-06-15',
    heightCm: 180,
  },
  {
    // Signed summer 2026 from Esenler Erokspor. Guadeloupe international.
    slug: 'dimitri-cavare',
    number: null,
    position: 'defender',
    ar: ['ديميتري كافاري', 'كافاري'],
    he: ['דימיטרי קבארה', 'קבארה'],
    en: ['Dimitri Cavaré', 'Cavaré'],
    apps: 0,
    goals: 0,
    assists: 0,
    nationality: 'GP',
    born: '1995-02-05',
    heightCm: 183,
  },
  {
    // Rejoined summer 2026; 2025/26 was at Maccabi Bnei Reineh, so no Sakhnin stats.
    slug: 'eyad-abu-abaid',
    number: 5,
    position: 'defender',
    ar: ['إياد أبو عبيد', 'أبو عبيد'],
    he: ['איאד אבו עביד', 'אבו עביד'],
    en: ['Eyad Abu Abaid', 'Abu Abaid'],
    apps: 0,
    goals: 0,
    assists: 0,
    nationality: 'IL',
    born: '1994-12-31',
    heightCm: 183,
  },
  {
    // Promoted from the U19s this summer.
    slug: 'akram-zbedat',
    number: 44,
    position: 'defender',
    ar: ['أكرم زبيدات', 'زبيدات'],
    he: ['אכרם זבידאת', 'זבידאת'],
    en: ['Akram Zbedat', 'Zbedat'],
    apps: 0,
    goals: 0,
    assists: 0,
    nationality: 'IL',
    born: '2007-11-01',
    heightCm: null,
  },
  // Arabic only — on purpose; see the file comment.
  {
    slug: 'ali-gnameh',
    number: null,
    position: 'defender',
    ar: ['علي غنامة', 'غنامة'],
    he: ['', ''],
    en: ['', ''],
    apps: 0,
    goals: 0,
    assists: 0,
    nationality: 'IL',
    born: '2007-06-01',
    heightCm: 190,
  },
  {
    // Signed summer 2026 from Hapoel Haifa.
    slug: 'sana-gomes',
    number: 92,
    position: 'defender',
    ar: ['سانا غوميس', 'سانا'],
    he: ['סאנא גומס', 'סאנא'],
    en: ['Saná Gomes', 'Saná'],
    apps: 0,
    goals: 0,
    assists: 0,
    nationality: 'GW',
    born: '1999-10-10',
    heightCm: 178,
  },
  {
    // Season-long loan from Maccabi Tel Aviv, signed 21 July 2026.
    slug: 'amit-karadi',
    number: 17,
    position: 'defender',
    ar: ['عميت كرادي', 'كرادي'],
    he: ['עמית קרדי', 'קרדי'],
    en: ['Amit Karadi', 'Karadi'],
    apps: 0,
    goals: 0,
    assists: 0,
    nationality: 'IL',
    born: '2006-06-21',
    heightCm: 175,
  },
  {
    slug: 'mohamad-ganame',
    number: null,
    position: 'defender',
    ar: ['محمد غنامة', 'م. غنامة'],
    he: ['מוחמד גנאמה', 'גנאמה'],
    en: ['Mohamad Ganame', 'Ganame'],
    apps: 3,
    goals: 0,
    assists: 0,
    nationality: 'IL',
    born: '2004-06-05',
    heightCm: 180,
  },

  // ---- Midfielders -------------------------------------------------------------------
  {
    // Signed summer 2026 from İstanbulspor. Lithuania international.
    slug: 'modestas-vorobjovas',
    number: 8,
    position: 'midfielder',
    ar: ['موديستاس فوروبيوفاس', 'فوروبيوفاس'],
    he: ['מודסטס וורוביובס', 'וורוביובס'],
    en: ['Modestas Vorobjovas', 'Vorobjovas'],
    apps: 0,
    goals: 0,
    assists: 0,
    nationality: 'LT',
    born: '1995-12-30',
    heightCm: 178,
  },
  {
    slug: 'ahmad-taha',
    number: 6,
    position: 'midfielder',
    ar: ['أحمد طه', 'طه'],
    he: ['אחמד טאהא', 'טאהא'],
    en: ['Ahmad Taha', 'Taha'],
    apps: 14,
    goals: 1,
    assists: 0,
    nationality: 'IL',
    born: '2005-01-09',
    heightCm: 183,
  },
  {
    slug: 'rani-sif',
    number: null,
    position: 'midfielder',
    ar: ['راني سيف', 'سيف'],
    he: ['ראני סיף', 'סיף'],
    en: ['Rani Sif', 'Sif'],
    apps: 0,
    goals: 0,
    assists: 0,
    nationality: 'IL',
    born: '2006-02-01',
    heightCm: null,
  },
  {
    // Signed summer 2026 from Akritas Chlorakas.
    slug: 'carlitos',
    number: 18,
    position: 'midfielder',
    ar: ['كارليتوس', 'كارليتوس'],
    he: ['קרליטוס', 'קרליטוס'],
    en: ['Carlitos', 'Carlitos'],
    apps: 0,
    goals: 0,
    assists: 0,
    nationality: 'AO',
    born: '1999-05-16',
    heightCm: 185,
  },
  {
    slug: 'mustafa-sheikh-yosef',
    number: null,
    position: 'midfielder',
    ar: ['مصطفى شيخ يوسف', 'شيخ يوسف'],
    he: ["מוסטפא שייח' יוסף", "שייח' יוסף"],
    en: ['Mustafa Sheikh Yosef', 'Sheikh Yosef'],
    apps: 19,
    goals: 2,
    assists: 1,
    nationality: 'IL',
    born: '1996-07-24',
    heightCm: 190,
  },
  {
    // Signed summer 2026 from SC Kiryat Yam.
    slug: 'niv-livnat',
    number: null,
    position: 'midfielder',
    ar: ['نيف ليفنات', 'ليفنات'],
    he: ['ניב ליבנת', 'ליבנת'],
    en: ['Niv Livnat', 'Livnat'],
    apps: 0,
    goals: 0,
    assists: 0,
    nationality: 'IL',
    born: '2002-01-03',
    heightCm: 183,
  },
  {
    slug: 'mathew-anim-cudjoe',
    number: 10,
    position: 'midfielder',
    ar: ['ماثيو أنيم كودجو', 'كودجو'],
    he: ["מתיו אנים קוג'ו", "קוג'ו"],
    en: ['Mathew Anim Cudjoe', 'Anim Cudjoe'],
    apps: 24,
    goals: 2,
    assists: 2,
    nationality: 'GH',
    born: '2003-11-11',
    heightCm: 163,
  },

  // ---- Forwards ----------------------------------------------------------------------
  {
    slug: 'ahmad-salman',
    number: 29,
    position: 'forward',
    ar: ['أحمد سلمان', 'سلمان'],
    he: ['אחמד סלמן', 'סלמן'],
    en: ['Ahmad Salman', 'Salman'],
    apps: 25,
    goals: 6,
    assists: 3,
    nationality: 'IL',
    born: '2004-03-21',
    heightCm: 185,
  },
  {
    slug: 'jubayer-bushnak',
    number: 21,
    position: 'forward',
    ar: ['جبير بشناق', 'بشناق'],
    he: ["ג'ובייר בושנאק", 'בושנאק'],
    en: ['Jubayer Bushnak', 'Bushnak'],
    apps: 26,
    goals: 5,
    assists: 1,
    nationality: 'IL',
    born: '2003-05-21',
    heightCm: 183,
  },
  {
    // Signed summer 2026 from Maccabi Netanya.
    slug: 'loai-helf',
    number: null,
    position: 'forward',
    ar: ['لؤي حلف', 'حلف'],
    he: ['לואי חלף', 'חלף'],
    en: ['Loai Helf', 'Helf'],
    apps: 0,
    goals: 0,
    assists: 0,
    nationality: 'IL',
    born: '2000-08-08',
    heightCm: 185,
  },
  {
    slug: 'baseel-khuri',
    number: 24,
    position: 'forward',
    ar: ['باسل خوري', 'خوري'],
    he: ['בסיל חורי', 'חורי'],
    en: ['Baseel Khuri', 'Khuri'],
    apps: 19,
    goals: 1,
    assists: 0,
    nationality: 'IL',
    born: '2003-12-16',
    heightCm: 175,
  },
  {
    slug: 'shaker-abu-husein',
    number: 16,
    position: 'forward',
    ar: ['شاكر أبو حسين', 'أبو حسين'],
    he: ['שאקר אבו חוסיין', 'אבו חוסיין'],
    en: ['Shaker Abu Husein', 'Abu Husein'],
    apps: 1,
    goals: 0,
    assists: 0,
    nationality: 'IL',
    born: '2006-06-12',
    heightCm: 185,
  },
];

/**
 * The real technical staff. Abukasis was appointed in February 2026 — his second spell at
 * the club — on a contract through the end of 2026/27.
 */
const STAFF: {
  slug: string;
  role: StaffRole;
  order: number;
  ar: [string, string];
  he: [string, string];
  en: [string, string];
}[] = [
  {
    slug: 'yossi-abukasis',
    role: 'head_coach',
    order: 0,
    ar: ['يوسي أبوكسيس', 'المدرب الرئيسي'],
    he: ['יוסי אבוקסיס', 'מאמן ראשי'],
    en: ['Yossi Abukasis', 'Head Coach'],
  },
  {
    slug: 'ohad-kadossi',
    role: 'assistant_coach',
    order: 1,
    ar: ['أوهاد كدوسي', 'مدرب مساعد'],
    he: ['אוהד קדוסי', 'עוזר מאמן'],
    en: ['Ohad Kadossi', 'Assistant Coach'],
  },
  {
    slug: 'eid-barbara',
    role: 'goalkeeping_coach',
    order: 2,
    ar: ['عيد بربارة', 'مدرب حراس المرمى'],
    he: ['עיד ברברה', 'מאמן שוערים'],
    en: ['Eid Barbara', 'Goalkeeping Coach'],
  },
  {
    slug: 'tarek-natour',
    role: 'fitness_coach',
    order: 3,
    ar: ['طارق ناطور', 'مدرب لياقة بدنية'],
    he: ['טארק נאטור', 'מאמן כושר'],
    en: ['Tarek Natour', 'Fitness Coach'],
  },
];

async function main(): Promise<void> {
  const club = await prisma.team.findFirst({ where: { isClub: true }, select: { id: true } });
  if (!club) {
    throw new Error('No club team seeded. Run: npm run db:seed-football -w @sakhnin/api');
  }

  console.log('Seeding squad…');

  // Retire the old placeholder rows ("Demo Player One", slugs p-*/s-*) so a database that
  // was seeded before this file held the real squad does not show both. Deletion cascades
  // to their translations and lineup entries; poll options are rebuilt by db:seed-polls.
  const oldPlayers = await prisma.player.deleteMany({ where: { slug: { startsWith: 'p-' } } });
  const oldStaff = await prisma.staffMember.deleteMany({
    where: { slug: { startsWith: 's-' } },
  });
  if (oldPlayers.count + oldStaff.count > 0) {
    console.log(`  removed ${oldPlayers.count + oldStaff.count} placeholder row(s)`);
  }

  for (const p of PLAYERS) {
    // One field set shared by both branches. Listing them separately is how a re-run
    // silently skips a newly added column: the row already exists, so only `update`
    // runs, and anything present only in `create` never lands.
    const fields = {
      squadNumber: p.number,
      position: p.position,
      appearances: p.apps,
      goals: p.goals,
      assists: p.assists,
      nationality: p.nationality,
      heightCm: p.heightCm,
      dateOfBirth: new Date(p.born),
    };

    const row = await prisma.player.upsert({
      where: { slug: p.slug },
      update: fields,
      create: { id: randomUUID(), slug: p.slug, teamId: club.id, ...fields },
    });

    for (const locale of ['ar', 'he', 'en'] as const) {
      const [fullName, shortName] = p[locale];
      if (!fullName) continue; // deliberately untranslated
      await prisma.playerTranslation.upsert({
        where: { playerId_locale: { playerId: row.id, locale } },
        update: { fullName, shortName },
        create: { playerId: row.id, locale, fullName, shortName },
      });
    }
  }
  console.log(`  ${PLAYERS.length} players`);

  for (const s of STAFF) {
    const row = await prisma.staffMember.upsert({
      where: { slug: s.slug },
      update: { role: s.role, sortOrder: s.order },
      create: {
        id: randomUUID(),
        slug: s.slug,
        teamId: club.id,
        role: s.role,
        sortOrder: s.order,
      },
    });
    for (const locale of ['ar', 'he', 'en'] as const) {
      const [fullName, roleName] = s[locale];
      await prisma.staffMemberTranslation.upsert({
        where: { staffMemberId_locale: { staffMemberId: row.id, locale } },
        update: { fullName, roleName },
        create: { staffMemberId: row.id, locale, fullName, roleName },
      });
    }
  }
  console.log(`  ${STAFF.length} staff`);
  console.log('Done.');
}

main()
  .catch((e: unknown) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
