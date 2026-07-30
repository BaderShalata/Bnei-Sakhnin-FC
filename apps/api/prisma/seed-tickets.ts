/**
 * Ticket types for the next fixture, so the buy flow has something to show.
 *
 * Prices in agorot: 45.00 and 90.00 shekels. Idempotent — re-running replaces the bands
 * rather than stacking a second set.
 */
import { PrismaClient } from '@prisma/client';
import { uuidv7 } from '../src/shared/database/uuid';

const prisma = new PrismaClient();

const BANDS = [
  { key: 'standing', priceMinor: 4500, capacity: 500, ar: 'مدرج', he: 'יציע', en: 'Standing' },
  { key: 'seated', priceMinor: 9000, capacity: 200, ar: 'مقعد', he: 'מושב', en: 'Seated' },
];

async function main(): Promise<void> {
  const match = await prisma.match.findFirst({
    where: { status: 'scheduled', kickoffAt: { gt: new Date() } },
    orderBy: { kickoffAt: 'asc' },
    select: { id: true, kickoffAt: true },
  });
  if (!match) throw new Error('No upcoming match. Run db:seed-football first.');

  for (const band of BANDS) {
    await prisma.ticketType.deleteMany({ where: { matchId: match.id, key: band.key } });
    await prisma.ticketType.create({
      data: {
        id: uuidv7(),
        matchId: match.id,
        key: band.key,
        priceMinor: band.priceMinor,
        capacity: band.capacity,
        // Sales close at kick-off. Selling a ticket to a match already under way is a
        // refund request, not a sale.
        salesCloseAt: match.kickoffAt,
        translations: {
          create: (['ar', 'he', 'en'] as const).map((locale) => ({
            id: uuidv7(),
            locale,
            name: band[locale],
          })),
        },
      },
    });
  }

  console.log(`Seeded ${BANDS.length} ticket types for the next fixture.`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
