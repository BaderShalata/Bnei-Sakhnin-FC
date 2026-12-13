-- The club website's squad page, read by the backend for each player's photo in the club's
-- kit (club-site/). Written by hand like the migrations before it: one new table, nothing
-- existing is touched.
CREATE TABLE "club_site_players" (
  "id" UUID NOT NULL,
  "name_ar" VARCHAR(120) NOT NULL,
  "name_en" VARCHAR(120) NOT NULL,
  "name_he" VARCHAR(120) NOT NULL,
  "shirt_number" INTEGER,
  "image_source" TEXT,
  "version" VARCHAR(12),
  "listed" BOOLEAN NOT NULL DEFAULT true,
  "checked_at" TIMESTAMPTZ(3) NOT NULL,

  CONSTRAINT "club_site_players_pkey" PRIMARY KEY ("id")
);
