/**
 * A Man of the Match poll against the most recent finished fixture.
 *
 * Seeded from the real squad rather than invented names, so the app shows something a
 * supporter would actually recognise. Idempotent: re-running replaces the poll's options
 * rather than accumulating a second set.
 */
import { PrismaClient } from '@prisma/client';
import { uuidv7 } from '../src/shared/database/uuid';

const prisma = new PrismaClient();

const QUESTION = {
  ar: 'من هو رجل المباراة؟',
  he: 'מי מצטיין המשחק?',
  en: 'Who was your Man of the Match?',
};

async function main(): Promise<void> {
  const match = await prisma.match.findFirst({
    where: { status: 'finished' },
    orderBy: { kickoffAt: 'desc' },
    select: { id: true, kickoffAt: true },
  });
  if (!match) throw new Error('No finished match to attach a poll to. Seed football first.');

  const players = await prisma.player.findMany({
    where: { isActive: true },
    orderBy: { squadNumber: 'asc' },
    take: 5,
    select: { id: true, translations: { select: { locale: true, fullName: true } } },
  });
  if (players.length === 0) throw new Error('No players. Run db:seed-squad first.');

  // Every seeded MOTM poll, not only this match's: "most recent finished match" moves
  // whenever the fixtures are re-seeded, and a poll left behind on the previous most
  // recent match keeps showing whatever squad existed when it was created.
  await prisma.poll.deleteMany({ where: { type: 'motm' } });

  const pollId = uuidv7();
  await prisma.poll.create({
    data: {
      id: pollId,
      type: 'motm',
      status: 'open',
      matchId: match.id,
      multiSelect: false,
      maxSelections: 1,
      verifiedOnly: true,
      // Opened at kick-off and running for a week, so the seeded poll is live whenever
      // someone runs this rather than only in the hour it was created.
      opensAt: match.kickoffAt,
      closesAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      translations: {
        create: (['ar', 'he', 'en'] as const).map((locale) => ({
          id: uuidv7(),
          locale,
          question: QUESTION[locale],
        })),
      },
      options: {
        create: players.map((player, index) => ({
          id: uuidv7(),
          playerId: player.id,
          sortOrder: index,
          translations: {
            create: player.translations.map((t) => ({
              id: uuidv7(),
              locale: t.locale,
              label: t.fullName,
            })),
          },
        })),
      },
    },
  });

  console.log(`Seeded a Man of the Match poll with ${players.length} options.`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
