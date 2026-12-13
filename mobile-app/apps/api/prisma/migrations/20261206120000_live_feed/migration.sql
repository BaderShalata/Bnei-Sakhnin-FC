-- Live match data from API-Football, fetched by the backend and stored in the existing
-- football tables.
--
-- Written by hand rather than generated: `migrate diff` treats every object schema.prisma
-- cannot express as drift and tries to drop it (see the videos migration). Everything below
-- is an added nullable column or a new index, so nothing existing is touched and no row
-- needs a backfill.

-- When club staff took a match over from the feed. Null while the feed has it.
ALTER TABLE "matches" ADD COLUMN "feed_paused_at" TIMESTAMPTZ(3);

-- Feed events: the opposition's names as the provider spells them, and the identity the
-- feed reconciles on. Null on everything an operator recorded.
ALTER TABLE "match_events"
  ADD COLUMN "player_name" VARCHAR(120),
  ADD COLUMN "related_player_name" VARCHAR(120),
  ADD COLUMN "external_ref" VARCHAR(160);

-- The provider's id for a squad member, linked from lineups.
ALTER TABLE "players" ADD COLUMN "external_ref" VARCHAR(60);
CREATE UNIQUE INDEX "players_external_ref_key" ON "players"("external_ref");
