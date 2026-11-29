-- Restore the search columns and indexes.
--
-- They were added by a raw-SQL migration and then silently DROPped by a later
-- `prisma migrate diff --to-schema-datamodel`, which compares the live database against
-- schema.prisma and treats anything the schema does not mention as drift to remove.
-- Search then failed for every locale whose config was not already cached, and no test
-- caught it because none of them touch the database.
--
-- The columns are now declared in schema.prisma as Unsupported("tsvector"), so the diff
-- knows they belong and will leave them alone.

ALTER TABLE article_translations
  ADD COLUMN IF NOT EXISTS search_vector tsvector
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

ALTER TABLE player_translations
  ADD COLUMN IF NOT EXISTS search_vector tsvector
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

CREATE INDEX IF NOT EXISTS idx_article_translations_search
  ON article_translations USING GIN (search_vector);
CREATE INDEX IF NOT EXISTS idx_article_translations_title_trgm
  ON article_translations USING GIN (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_player_translations_search
  ON player_translations USING GIN (search_vector);
CREATE INDEX IF NOT EXISTS idx_player_translations_name_trgm
  ON player_translations USING GIN (full_name gin_trgm_ops);
