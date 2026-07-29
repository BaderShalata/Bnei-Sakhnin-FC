/**
 * Development squad.
 *
 * Placeholder players and staff (DATABASE_ERD.md §14). Names are obviously generic so
 * nobody mistakes them for the real squad; real data arrives from the club.
 *
 *   npm run db:seed-squad -w @sakhnin/api
 */
import { PrismaClient, type PlayerPosition, type StaffRole } from '@prisma/client';
import { randomUUID } from 'node:crypto';

const prisma = new PrismaClient();

interface Seed {
  slug: string;
  number: number;
  position: PlayerPosition;
  ar: [string, string];
  he: [string, string];
  en: [string, string];
  apps: number;
  goals: number;
  assists: number;
  nationality?: string;
}

const PLAYERS: Seed[] = [
  {
    slug: 'p-keeper-one',
    number: 1,
    position: 'goalkeeper',
    ar: ['لاعب تجريبي 1', 'ت. 1'],
    he: ['שחקן דמו 1', 'ד. 1'],
    en: ['Demo Player One', 'D. One'],
    apps: 18,
    goals: 0,
    assists: 0,
    nationality: 'IL',
  },
  {
    slug: 'p-keeper-two',
    number: 22,
    position: 'goalkeeper',
    ar: ['لاعب تجريبي 2', 'ت. 2'],
    he: ['שחקן דמו 2', 'ד. 2'],
    en: ['Demo Player Two', 'D. Two'],
    apps: 4,
    goals: 0,
    assists: 0,
    nationality: 'IL',
  },
  {
    slug: 'p-def-one',
    number: 2,
    position: 'defender',
    ar: ['لاعب تجريبي 3', 'ت. 3'],
    he: ['שחקן דמו 3', 'ד. 3'],
    en: ['Demo Player Three', 'D. Three'],
    apps: 20,
    goals: 1,
    assists: 2,
    nationality: 'IL',
  },
  {
    slug: 'p-def-two',
    number: 4,
    position: 'defender',
    ar: ['لاعب تجريبي 4', 'ت. 4'],
    he: ['שחקן דמו 4', 'ד. 4'],
    en: ['Demo Player Four', 'D. Four'],
    apps: 19,
    goals: 2,
    assists: 1,
    nationality: 'IL',
  },
  {
    slug: 'p-def-three',
    number: 5,
    position: 'defender',
    ar: ['لاعب تجريبي 5', 'ت. 5'],
    he: ['שחקן דמו 5', 'ד. 5'],
    en: ['Demo Player Five', 'D. Five'],
    apps: 15,
    goals: 0,
    assists: 0,
    nationality: 'MA',
  },
  {
    slug: 'p-mid-one',
    number: 6,
    position: 'midfielder',
    ar: ['لاعب تجريبي 6', 'ت. 6'],
    he: ['שחקן דמו 6', 'ד. 6'],
    en: ['Demo Player Six', 'D. Six'],
    apps: 21,
    goals: 3,
    assists: 5,
    nationality: 'IL',
  },
  {
    slug: 'p-mid-two',
    number: 8,
    position: 'midfielder',
    ar: ['لاعب تجريبي 7', 'ت. 7'],
    he: ['שחקן דמו 7', 'ד. 7'],
    en: ['Demo Player Seven', 'D. Seven'],
    apps: 17,
    goals: 1,
    assists: 4,
    nationality: 'IL',
  },
  {
    slug: 'p-mid-three',
    number: 10,
    position: 'midfielder',
    ar: ['لاعب تجريبي 8', 'ت. 8'],
    he: ['שחקן דמו 8', 'ד. 8'],
    en: ['Demo Player Eight', 'D. Eight'],
    apps: 22,
    goals: 6,
    assists: 7,
    nationality: 'BR',
  },
  {
    slug: 'p-fwd-one',
    number: 9,
    position: 'forward',
    ar: ['لاعب تجريبي 9', 'ت. 9'],
    he: ['שחקן דמו 9', 'ד. 9'],
    en: ['Demo Player Nine', 'D. Nine'],
    apps: 20,
    goals: 11,
    assists: 3,
    nationality: 'NG',
  },
  {
    slug: 'p-fwd-two',
    number: 11,
    position: 'forward',
    ar: ['لاعب تجريبي 10', 'ت. 10'],
    he: ['שחקן דמו 10', 'ד. 10'],
    en: ['Demo Player Ten', 'D. Ten'],
    apps: 16,
    goals: 5,
    assists: 6,
    nationality: 'IL',
  },
  // No Hebrew or English translation — exercises the locale fallback on this screen too.
  {
    slug: 'p-fwd-three',
    number: 17,
    position: 'forward',
    ar: ['لاعب تجريبي 11', 'ت. 11'],
    he: ['', ''],
    en: ['', ''],
    apps: 9,
    goals: 2,
    assists: 1,
    nationality: 'IL',
  },
];

const STAFF: {
  slug: string;
  role: StaffRole;
  order: number;
  ar: [string, string];
  he: [string, string];
  en: [string, string];
}[] = [
  {
    slug: 's-head-coach',
    role: 'head_coach',
    order: 0,
    ar: ['مدرب تجريبي', 'المدرب الرئيسي'],
    he: ['מאמן דמו', 'מאמן ראשי'],
    en: ['Demo Coach', 'Head Coach'],
  },
  {
    slug: 's-assistant',
    role: 'assistant_coach',
    order: 1,
    ar: ['مساعد تجريبي', 'مدرب مساعد'],
    he: ['עוזר דמו', 'עוזר מאמן'],
    en: ['Demo Assistant', 'Assistant Coach'],
  },
  {
    slug: 's-gk-coach',
    role: 'goalkeeping_coach',
    order: 2,
    ar: ['مدرب حراس تجريبي', 'مدرب حراس المرمى'],
    he: ['מאמן שוערים דמו', 'מאמן שוערים'],
    en: ['Demo GK Coach', 'Goalkeeping Coach'],
  },
];

async function main(): Promise<void> {
  const club = await prisma.team.findFirst({ where: { isClub: true }, select: { id: true } });
  if (!club) {
    throw new Error('No club team seeded. Run: npm run db:seed-football -w @sakhnin/api');
  }

  console.log('Seeding development squad…');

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
      nationality: p.nationality ?? null,
      heightCm: 170 + ((p.number * 3) % 22),
      // Spread across a plausible range so the derived-age path on the player screen is
      // actually exercised rather than always skipped.
      dateOfBirth: new Date(
        Date.UTC(1994 + (p.number % 9), (p.number * 2) % 12, 1 + (p.number % 27)),
      ),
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
