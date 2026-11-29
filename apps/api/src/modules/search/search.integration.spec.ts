import { afterAll, describe, expect, it } from 'vitest';

import { PostgresSearchProvider } from './postgres-search.provider';
import { closeDatabase, prisma } from '@/test/integration-setup';
import type { PrismaService } from '@/shared/database/prisma.service';

/**
 * Search, against a real database.
 *
 * This file exists because of a specific failure. A generated Prisma migration dropped the
 * full-text columns and their indexes; search returned 500 for every locale; and it went
 * unnoticed for several commits because every other API test is a pure unit test. Forty
 * tests passed while the feature was entirely broken.
 *
 * These are deliberately shallow. They are not trying to characterise ranking quality —
 * they are trying to notice that search is gone.
 */
const provider = new PostgresSearchProvider(prisma as unknown as PrismaService);

afterAll(closeDatabase);

describe('search (integration)', () => {
  it('the generated search columns exist and are populated', async () => {
    // The exact objects a `migrate diff` removed once already.
    const rows = await prisma.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT count(*)::bigint AS count FROM article_translations WHERE search_vector IS NOT NULL`,
    );
    expect(Number(rows[0]?.count ?? 0)).toBeGreaterThan(0);
  });

  it('returns results for an Arabic term', async () => {
    const hits = await provider.search({ term: 'سخنين', locale: 'ar', limit: 10 });
    expect(hits.length).toBeGreaterThan(0);
  });

  it('returns results for an English term', async () => {
    const hits = await provider.search({ term: 'stadium', locale: 'en', limit: 10 });
    expect(hits.length).toBeGreaterThan(0);
  });

  it('does not fail for Hebrew, which has no stemmer in Postgres', async () => {
    // The locale that actually broke: 'he' falls back to the 'simple' configuration, and
    // the failure surfaced only in a Hebrew screenshot.
    const hits = await provider.search({ term: 'סכנין', locale: 'he', limit: 10 });
    expect(Array.isArray(hits)).toBe(true);
  });

  it('finds a partial word', async () => {
    // Needs trigram word_similarity. Plain similarity scores a short prefix badly against
    // a long title and returns nothing.
    const hits = await provider.search({ term: 'stadi', locale: 'en', limit: 10 });
    expect(hits.length).toBeGreaterThan(0);
  });

  it('tolerates a single-letter typo', async () => {
    const hits = await provider.search({ term: 'stadum', locale: 'en', limit: 10 });
    expect(hits.length).toBeGreaterThan(0);
  });

  it('returns nothing for a nonsense term', async () => {
    // The other half of the threshold: typo tolerance must not become "matches anything".
    const hits = await provider.search({ term: 'zzqwxvb', locale: 'en', limit: 10 });
    expect(hits).toHaveLength(0);
  });

  it('searches across languages and marks the fallback', async () => {
    // An English reader searching an Arabic-only term should still find it, labelled.
    const hits = await provider.search({ term: 'أكاديمية', locale: 'en', limit: 10 });
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]?.isFallbackLocale).toBe(true);
  });

  it('ignores a term shorter than two characters', async () => {
    expect(await provider.search({ term: 'a', locale: 'en', limit: 10 })).toHaveLength(0);
  });
});
