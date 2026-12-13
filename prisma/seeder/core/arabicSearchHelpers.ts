import prisma from "@/custom_utils/prisma";
import {ConsoleUtils} from "../seedUtils";

/* Helper types for raw queries */
type PgTrgmAvailableRow = { available: boolean };
type PgIndexExistsRow = { exists: boolean };

/* ------------------------------------------------------------------ */
/* Search infra                                                        */
/* ------------------------------------------------------------------ */
/**
 * Ensure pg_trgm/unaccent extensions + base GIN trigram indexes exist.
 * Safe to run multiple times.
 */
export async function ensureSearchInfra() {
    // 1) Enable extensions
    await prisma.$executeRawUnsafe(`CREATE EXTENSION IF NOT EXISTS pg_trgm;`);
    await prisma.$executeRawUnsafe(`CREATE EXTENSION IF NOT EXISTS unaccent;`);

    // 2) English full name (lowercased)
    await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS idx_userprofile_fullname_eng_trgm
            ON "UserProfile"
            USING GIN (
            (lower (
            coalesce ("firstName"->>'eng','') || ' ' ||
            coalesce ("secondName"->>'eng','') || ' ' ||
            coalesce ("thirdName"->>'eng','') || ' ' ||
            coalesce ("lastName"->>'eng','')
            )) gin_trgm_ops
            );
    `);

    // 3) Arabic full name (normalized)
    await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS idx_userprofile_fullname_ara_trgm
            ON "UserProfile"
            USING GIN (
            (public.normalize_arabic(
            coalesce ("firstName"->>'ara','') || ' ' ||
            coalesce ("secondName"->>'ara','') || ' ' ||
            coalesce ("thirdName"->>'ara','') || ' ' ||
            coalesce ("lastName"->>'ara','')
            )) gin_trgm_ops
            );
    `);

    // 4) Arabic full name (normalized, then remove spaces)
    await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS idx_userprofile_fullname_ara_nospace_trgm
            ON "UserProfile"
            USING GIN (
            (public.normalize_arabic_no_space(
            coalesce ("firstName"->>'ara','') || ' ' ||
            coalesce ("secondName"->>'ara','') || ' ' ||
            coalesce ("thirdName"->>'ara','') || ' ' ||
            coalesce ("lastName"->>'ara','')
            )) gin_trgm_ops
            );
    `);

    ConsoleUtils.success("Search Infra: extensions + trigram indexes ensured.");
}

/**
 * Create/replace normalization functions (schema-qualified).
 * Keep IMMUTABLE for functional indexes.
 */
export async function createNormalizeArabicFunctions() {
    // This version removes Arabic diacritics using literal characters,
    // and unifies hamzated alef, etc. All patterns are literal UTF-8.
    await prisma.$executeRawUnsafe(`
    CREATE OR REPLACE FUNCTION public.normalize_arabic(text)
    RETURNS text AS $$
      SELECT btrim(
        regexp_replace(                                         -- 12) collapse multiple spaces
          regexp_replace(                                       -- 11) remove punctuation (Arabic + ASCII)
            translate(                                          -- 10) digits: Arabic/Persian -> ASCII
              regexp_replace(                                   -- 9) Lam-Alef presentation forms -> "Ù„Ø§"
                regexp_replace(                                 -- 8) remove standalone hamza (Ø¡)
                  regexp_replace(                               -- 7) map ya-hamza (Ø¦) -> ÙŠ
                    regexp_replace(                             -- 6) map waw-hamza (Ø¤) -> Ùˆ
                      regexp_replace(                           -- 5) map ta marbuta (Ø©) -> Ù‡
                        regexp_replace(                         -- 4) map alif maqsura (Ù‰) -> ÙŠ
                          regexp_replace(                       -- 3) remove tatweel (Ù€)
                            regexp_replace(                     -- 2) unify alef variants (Ø¢/Ø£/Ø¥/Ù±) -> Ø§
                              regexp_replace(                   -- 1) strip ZWJ/ZWNJ
                                regexp_replace(                 -- 0) remove Arabic diacritics (literal chars)
                                  coalesce($1, ''),
                                  '[Ù‹ÙŒÙÙŽÙÙÙ‘Ù’Ù“Ù°Ù”]+',             -- tanween/shadda/sukun/madda/superscript alef/combining hamza
                                  '',
                                  'g'
                                ),
                                '[\u200C\u200D]',               -- ZWNJ/ZWJ (literal via codepoint OK here)
                                '',
                                'g'
                              ),
                              '[Ø¢Ø£Ø¥Ù±]',
                              'Ø§',
                              'g'
                            ),
                            'Ù€',                                -- tatweel
                            '',
                            'g'
                          ),
                          'Ù‰',                                  -- alif maqsura -> ya
                          'ÙŠ',
                          'g'
                        ),
                        'Ø©',                                    -- ta marbuta -> ha
                        'Ù‡',
                        'g'
                      ),
                      'Ø¤',                                      -- waw-hamza -> waw
                      'Ùˆ',
                      'g'
                    ),
                    'Ø¦',                                        -- ya-hamza -> ya
                    'ÙŠ',
                    'g'
                  ),
                  'Ø¡',                                          -- standalone hamza -> delete
                  '',
                  'g'
                ),
                '[ï±µ-ï±¸ï±¹-ï±¼]',                                   -- common Lam-Alef presentation forms -> "Ù„Ø§"
                'Ù„Ø§',
                'g'
              ),
              'Ù Ù¡Ù¢Ù£Ù¤Ù¥Ù¦Ù§Ù¨Ù©Û°Û±Û²Û³Û´ÛµÛ¶Û·Û¸Û¹',
              '01234567890123456789'
            ),
            '(?:[ØŒØ›ØŸÙªÙ«Ù¬Ù­â€¦Â«Â»â€œâ€])|[[:punct:]]',
            '',
            'g'
          ),
          '\\s+',
          ' ',
          'g'
        )
      );
    $$ LANGUAGE SQL IMMUTABLE;
  `);

    await prisma.$executeRawUnsafe(`
    CREATE OR REPLACE FUNCTION public.normalize_arabic_no_space(text)
    RETURNS text AS $$
      SELECT regexp_replace(public.normalize_arabic($1), '\\s+', '', 'g');
    $$ LANGUAGE SQL IMMUTABLE;
  `);

    ConsoleUtils.success("normalize_arabic / normalize_arabic_no_space recreated with literal diacritics.");
}

/**
 * Reindex/create Arabic normalized trigram index.
 */
export async function refreshArabicTrgmIndex() {
    const indexName = "idx_userprofile_fullname_ara_trgm";

    const hasTrgm = await prisma
        .$queryRawUnsafe<PgTrgmAvailableRow[]>(
            `SELECT EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_trgm') AS available;`
        )
        .then((rows: PgTrgmAvailableRow[]) => rows?.[0]?.available === true)
        .catch(() => false);

    if (!hasTrgm) {
        ConsoleUtils.warn("pg_trgm not available; skipping Arabic trigram index (refresh/create).");
        return;
    }

    const exists = await prisma
        .$queryRawUnsafe<PgIndexExistsRow[]>(
            `SELECT EXISTS (SELECT 1
                            FROM pg_class c
                                     JOIN pg_namespace n ON n.oid = c.relnamespace
                            WHERE c.relkind = 'i'
                              AND c.relname = $1) AS exists;`,
            indexName
        )
        .then((rows: PgIndexExistsRow[]) => rows?.[0]?.exists === true)
        .catch(() => false);

    if (exists) {
        try {
            await prisma.$executeRawUnsafe(`REINDEX INDEX CONCURRENTLY ${indexName};`);
            ConsoleUtils.success(`Reindexed ${indexName} CONCURRENTLY.`);
            return;
        } catch (e) {
            ConsoleUtils.warn(
                `REINDEX CONCURRENTLY failed for ${indexName}. Will fallback to drop/create. ${String(e)}`
            );
            await prisma.$executeRawUnsafe(`DROP INDEX IF EXISTS ${indexName};`);
        }
    }

    await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS ${indexName}
            ON "UserProfile"
            USING GIN (
            (public.normalize_arabic(
            coalesce ("firstName"->>'ara','') || ' ' ||
            coalesce ("secondName"->>'ara','') || ' ' ||
            coalesce ("thirdName"->>'ara','') || ' ' ||
            coalesce ("lastName"->>'ara','')
            )) gin_trgm_ops
            );
    `);
    ConsoleUtils.success(`Created ${indexName}.`);
}

/**
 * Reindex/create Arabic no-space normalized trigram index.
 */
export async function refreshArabicTrgmNoSpaceIndex() {
    const indexName = "idx_userprofile_fullname_ara_nospace_trgm";

    const hasTrgm = await prisma
        .$queryRawUnsafe<PgTrgmAvailableRow[]>(
            `SELECT EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_trgm') AS available;`
        )
        .then((rows: PgTrgmAvailableRow[]) => rows?.[0]?.available === true)
        .catch(() => false);

    if (!hasTrgm) {
        ConsoleUtils.warn("pg_trgm not available; skipping Arabic no-space trigram index (refresh/create).");
        return;
    }

    const exists = await prisma
        .$queryRawUnsafe<PgIndexExistsRow[]>(
            `SELECT EXISTS (SELECT 1
                            FROM pg_class c
                                     JOIN pg_namespace n ON n.oid = c.relnamespace
                            WHERE c.relkind = 'i'
                              AND c.relname = $1) AS exists;`,
            indexName
        )
        .then((rows: PgIndexExistsRow[]) => rows?.[0]?.exists === true)
        .catch(() => false);

    if (exists) {
        try {
            await prisma.$executeRawUnsafe(`REINDEX INDEX CONCURRENTLY ${indexName};`);
            ConsoleUtils.success(`Reindexed ${indexName} CONCURRENTLY.`);
            return;
        } catch (e) {
            ConsoleUtils.warn(
                `REINDEX CONCURRENTLY failed for ${indexName}. Will fallback to drop/create. ${String(e)}`
            );
            await prisma.$executeRawUnsafe(`DROP INDEX IF EXISTS ${indexName};`);
        }
    }

    await prisma.$executeRawUnsafe(`
        CREATE INDEX IF NOT EXISTS ${indexName}
            ON "UserProfile"
            USING GIN (
            (public.normalize_arabic_no_space(
            coalesce ("firstName"->>'ara','') || ' ' ||
            coalesce ("secondName"->>'ara','') || ' ' ||
            coalesce ("thirdName"->>'ara','') || ' ' ||
            coalesce ("lastName"->>'ara','')
            )) gin_trgm_ops
            );
    `);
    ConsoleUtils.success(`Created ${indexName}.`);
}
