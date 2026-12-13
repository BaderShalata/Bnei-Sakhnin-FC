import { PrismaClient } from '@prisma/client';

/**
 * One client, shared across the integration suite.
 *
 * Deliberately reads DATABASE_URL rather than spinning up a container: the same stack
 * developers already run locally is the one these tests should exercise, and CI supplies
 * its own Postgres service.
 */
export const prisma = new PrismaClient();

export async function closeDatabase(): Promise<void> {
  await prisma.$disconnect();
}
