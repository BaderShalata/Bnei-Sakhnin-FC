import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { SearchProvider, type SearchHit, type SearchQuery } from './search.provider';

interface RawHit {
  kind: string;
  slug: string;
  title: string;
  subtitle: string | null;
  locale: string;
  score: number;
}

/**
 * Postgres-backed search.
 *
 * Two mechanisms, combined:
 *
 *   - **Full-text** over a generated tsvector, weighted so a title match outranks a body
 *     match. Stemmed for Arabic and English; exact-token for Hebrew, which Postgres has no
 *     dictionary for.
 *   - **Trigram word similarity** (`<%`), not plain similarity (`%`). Plain similarity
 *     compares whole strings, so "stadi" scores poorly against "Improvements at Doha
 *     Stadium" simply because the title is long, and partial words find nothing.
 *     `word_similarity` matches against the best-matching word inside the string, which
 *     is what someone typing halfway through a word actually means. Script-agnostic, so
 *     it also covers Hebrew where stemming cannot.
 *
 * Results are searched across every locale, not only the requested one, and each hit
 * reports which language it was found in. A supporter searching in English for a player
 * whose name exists only in Arabic should still find him.
 */
@Injectable()
export class PostgresSearchProvider extends SearchProvider {
  readonly name = 'postgres';

  constructor(private readonly prisma: PrismaService) {
    super();
  }

  /**
   * Trigram threshold for fuzzy matching.
   *
   * Postgres defaults to 0.6, which rejects ordinary single-letter typos. Measured against
   * this dataset: "stadum" for "Stadium" scores 0.571 and "saknin" for "Sakhnin" scores
   * 0.500, while nonsense scores 0.000. The gap between a real typo and noise is enormous,
   * so 0.45 buys typo tolerance without letting anything meaningless through.
   *
   * Applied per query with SET LOCAL rather than as a server setting, so it stays scoped
   * to search and does not silently change the behaviour of anything else using pg_trgm.
   */
  private static readonly WORD_SIMILARITY_THRESHOLD = 0.45;

  async search(query: SearchQuery): Promise<SearchHit[]> {
    const term = query.term.trim();
    if (term.length < 2) return [];

    const kinds = query.kinds ?? ['article', 'player'];
    const config =
      query.locale === 'ar' ? 'arabic' : query.locale === 'en' ? 'english' : 'simple';

    const rows = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(
        `SET LOCAL pg_trgm.word_similarity_threshold = ${PostgresSearchProvider.WORD_SIMILARITY_THRESHOLD}`,
      );
      return tx.$queryRawUnsafe<RawHit[]>(
        `
      WITH q AS (
        SELECT
          plainto_tsquery($1::regconfig, $2) AS tsq,
          $2::text AS raw
      )
      SELECT * FROM (
        SELECT
          'article' AS kind,
          a.slug,
          t.title,
          t.summary AS subtitle,
          t.locale,
          GREATEST(
            ts_rank(t.search_vector, q.tsq),
            word_similarity(q.raw, t.title) * 0.6
          ) AS score
        FROM article_translations t
        JOIN articles a ON a.id = t.article_id
        CROSS JOIN q
        WHERE a.status = 'published'
          AND a.deleted_at IS NULL
          AND a.published_at <= now()
          AND $3 = true
          AND (t.search_vector @@ q.tsq OR q.raw <% t.title)

        UNION ALL

        SELECT
          'player' AS kind,
          p.slug,
          pt.full_name AS title,
          p.position::text AS subtitle,
          pt.locale,
          GREATEST(
            ts_rank(pt.search_vector, q.tsq),
            word_similarity(q.raw, pt.full_name) * 0.6
          ) AS score
        FROM player_translations pt
        JOIN players p ON p.id = pt.player_id
        CROSS JOIN q
        WHERE p.is_active = true
          AND $4 = true
          AND (pt.search_vector @@ q.tsq OR q.raw <% pt.full_name)
      ) hits
      ORDER BY
        -- A hit in the requested language ranks above the same relevance in another,
        -- so a fallback result never displaces something the reader can actually read.
        (hits.locale = $5) DESC,
        hits.score DESC
      LIMIT $6
      `,
        config,
        term,
        kinds.includes('article'),
        kinds.includes('player'),
        query.locale,
        query.limit,
      );
    });

    // One hit per slug: the same article matching in three languages is one article, and
    // showing it three times pushes everything else off the screen.
    const seen = new Set<string>();
    const hits: SearchHit[] = [];
    for (const row of rows) {
      const key = `${row.kind}:${row.slug}`;
      if (seen.has(key)) continue;
      seen.add(key);
      hits.push({
        kind: row.kind as SearchHit['kind'],
        slug: row.slug,
        title: row.title,
        subtitle: row.subtitle,
        locale: row.locale,
        isFallbackLocale: row.locale !== query.locale,
        score: Number(row.score),
      });
    }
    return hits;
  }
}
