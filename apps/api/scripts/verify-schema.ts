/**
 * Post-migration schema verification.
 *
 * Some database objects cannot be expressed in schema.prisma — generated columns, and
 * indexes with an operator class such as `gin_trgm_ops`. Anything Prisma cannot see,
 * `prisma migrate diff` treats as drift and the next generated migration DROPs it.
 *
 * That is not hypothetical. The full-text search columns and all four of their indexes
 * were silently dropped by an unrelated migration, and search failed for every locale
 * until a screenshot in Hebrew happened to show the error. No test caught it because none
 * of them touch the database.
 *
 * This runs after `migrate deploy` in CI, so the next time it happens the build fails
 * instead of the feature.
 *
 *   npm run db:verify -w @sakhnin/api
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const REQUIRED_COLUMNS: { table: string; column: string }[] = [
  { table: 'article_translations', column: 'search_vector' },
  { table: 'player_translations', column: 'search_vector' },
];

const REQUIRED_INDEXES = [
  'idx_article_translations_search',
  'idx_article_translations_title_trgm',
  'idx_player_translations_search',
  'idx_player_translations_name_trgm',
  // Partial, so Prisma cannot express it and therefore cannot see it — the same blind spot
  // that let a generated migration DROP the four above.
  'idx_outbox_messages_pending_attempt',
];

const REQUIRED_EXTENSIONS = ['pg_trgm', 'citext'];

async function main(): Promise<void> {
  const problems: string[] = [];

  for (const { table, column } of REQUIRED_COLUMNS) {
    const rows = await prisma.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT count(*)::bigint AS count FROM information_schema.columns
       WHERE table_name = $1 AND column_name = $2`,
      table,
      column,
    );
    if (Number(rows[0]?.count ?? 0) === 0) {
      problems.push(`missing column ${table}.${column}`);
    }
  }

  for (const index of REQUIRED_INDEXES) {
    const rows = await prisma.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT count(*)::bigint AS count FROM pg_indexes WHERE indexname = $1`,
      index,
    );
    if (Number(rows[0]?.count ?? 0) === 0) problems.push(`missing index ${index}`);
  }

  for (const extension of REQUIRED_EXTENSIONS) {
    const rows = await prisma.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT count(*)::bigint AS count FROM pg_extension WHERE extname = $1`,
      extension,
    );
    if (Number(rows[0]?.count ?? 0) === 0) problems.push(`missing extension ${extension}`);
  }

  // A live query, not only catalogue lookups: the objects can exist and still not work,
  // for instance if a generated column's expression references a dropped configuration.
  try {
    await prisma.$queryRawUnsafe(
      `SELECT count(*) FROM article_translations t
       WHERE t.search_vector @@ plainto_tsquery('simple'::regconfig, 'test')`,
    );
  } catch (error) {
    problems.push(
      `search query failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  if (problems.length > 0) {
    console.error('Schema verification FAILED:');
    for (const problem of problems) console.error(`  - ${problem}`);
    console.error(
      '\nThese objects are not expressible in schema.prisma, so `prisma migrate diff`' +
        '\ndrops them. Restore them in a migration and check the generated SQL before' +
        '\napplying it.',
    );
    process.exitCode = 1;
    return;
  }

  console.log(
    `Schema verified: ${REQUIRED_COLUMNS.length} generated columns, ` +
      `${REQUIRED_INDEXES.length} indexes, ${REQUIRED_EXTENSIONS.length} extensions.`,
  );
}

main()
  .catch((e: unknown) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
