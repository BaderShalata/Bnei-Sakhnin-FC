-- The starting eleven on a pitch: where each starter stands and in which formation, and the
-- club's own copies of the players' photos.
--
-- Written by hand, like the live feed migration before it and for the same reason. Added
-- nullable columns, one index and one new table: nothing existing is touched and no row
-- needs a backfill here (the feed fills grids and formations in as it re-reads matches).

-- Each side's formation, from the lineups.
ALTER TABLE "matches"
  ADD COLUMN "home_formation" VARCHAR(16),
  ADD COLUMN "away_formation" VARCHAR(16);

-- Where a starter stands, and the feed's id for the player whose photo goes with the row.
ALTER TABLE "match_lineup_entries"
  ADD COLUMN "grid" VARCHAR(8),
  ADD COLUMN "external_ref" VARCHAR(60);
CREATE INDEX "match_lineup_entries_external_ref_idx" ON "match_lineup_entries"("external_ref");

-- One row per player the feed has put in a lineup: the version of the club's copy of their
-- photo, or null when the provider has none.
CREATE TABLE "feed_player_photos" (
  "external_ref" VARCHAR(60) NOT NULL,
  "version" VARCHAR(12),
  "checked_at" TIMESTAMPTZ(3) NOT NULL,

  CONSTRAINT "feed_player_photos_pkey" PRIMARY KEY ("external_ref")
);
