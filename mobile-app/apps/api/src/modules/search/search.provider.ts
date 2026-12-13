export type SearchResultKind = 'article' | 'player';

export interface SearchHit {
  kind: SearchResultKind;
  /** Slug, so the client can navigate without a second lookup. */
  slug: string;
  title: string;
  subtitle: string | null;
  locale: string;
  isFallbackLocale: boolean;
  /** Relative, provider-specific. Only the ordering is meaningful. */
  score: number;
}

export interface SearchQuery {
  term: string;
  locale: string;
  limit: number;
  kinds?: SearchResultKind[];
}

/**
 * Search behind an interface (docs/ARCHITECTURE.md §13.1, `search/`).
 *
 * The Postgres implementation below is genuinely useful at this size, and it is also
 * genuinely limited: Postgres ships a stemmer for Arabic and English but none for Hebrew,
 * so Hebrew matching is exact-token only. Replacing it with a real engine later is a
 * matter of writing another implementation of this interface, not of unpicking search from
 * every call site.
 */
export abstract class SearchProvider {
  abstract search(query: SearchQuery): Promise<SearchHit[]>;

  /** Named so the response can say honestly what answered it. */
  abstract readonly name: string;
}
