-- Full-text search.
--
-- Postgres ships a snowball stemmer for Arabic and English but **not for Hebrew**, which
-- falls back to 'simple' (exact token matching, no stemming). That is a real limitation
-- rather than an oversight: Hebrew results will miss inflected forms until a proper search
-- engine is introduced behind the SearchProvider interface.
--
-- pg_trgm complements this with trigram similarity, which is what makes partial words and
-- misspellings findable — and it is script-agnostic, so it works for Hebrew too.

CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

-- The config must be a literal for the expression to be immutable, hence the CASE rather
-- than passing the locale column straight to to_tsvector.
ALTER TABLE article_translations
  ADD COLUMN search_vector tsvector
  GENERATED ALWAYS AS (
    CASE locale
      WHEN 'ar' THEN
        setweight(to_tsvector('arabic', coalesce(title, '')), 'A') ||
        setweight(to_tsvector('arabic', coalesce(summary, '')), 'B') ||
        setweight(to_tsvector('arabic', coalesce(body, '')), 'C')
      WHEN 'en' THEN
        setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(summary, '')), 'B') ||
        setweight(to_tsvector('english', coalesce(body, '')), 'C')
      ELSE
        setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
        setweight(to_tsvector('simple', coalesce(summary, '')), 'B') ||
        setweight(to_tsvector('simple', coalesce(body, '')), 'C')
    END
  ) STORED;

CREATE INDEX idx_article_translations_search ON article_translations USING GIN (search_vector);
CREATE INDEX idx_article_translations_title_trgm ON article_translations USING GIN (title gin_trgm_ops);

ALTER TABLE player_translations
  ADD COLUMN search_vector tsvector
  GENERATED ALWAYS AS (
    CASE locale
      WHEN 'ar' THEN
        setweight(to_tsvector('arabic', coalesce(full_name, '')), 'A') ||
        setweight(to_tsvector('arabic', coalesce(biography, '')), 'C')
      WHEN 'en' THEN
        setweight(to_tsvector('english', coalesce(full_name, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(biography, '')), 'C')
      ELSE
        setweight(to_tsvector('simple', coalesce(full_name, '')), 'A') ||
        setweight(to_tsvector('simple', coalesce(biography, '')), 'C')
    END
  ) STORED;

CREATE INDEX idx_player_translations_search ON player_translations USING GIN (search_vector);
CREATE INDEX idx_player_translations_name_trgm ON player_translations USING GIN (full_name gin_trgm_ops);
