-- Sakhnin Junior: the app's page for the club's youngest supporters lists the articles in
-- this category, so the category has to exist wherever the app runs — not only where
-- someone happened to run the content seed. Hand-written and idempotent: a database that
-- already has the slug (from the seed, or a second run) is left exactly as it was.

INSERT INTO "categories" ("id", "slug", "sort_order", "is_active", "created_at", "updated_at")
SELECT gen_random_uuid(),
       'sakhnin-junior',
       COALESCE((SELECT MAX("sort_order") FROM "categories"), 0) + 1,
       true,
       CURRENT_TIMESTAMP,
       CURRENT_TIMESTAMP
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "category_translations" ("category_id", "locale", "name")
SELECT c."id", t."locale", t."name"
FROM "categories" c
CROSS JOIN (
    VALUES ('ar', 'سخنين جونيور'),
           ('he', 'סכנין ג׳וניור'),
           ('en', 'Sakhnin Junior')
) AS t("locale", "name")
WHERE c."slug" = 'sakhnin-junior'
ON CONFLICT ("category_id", "locale") DO NOTHING;
