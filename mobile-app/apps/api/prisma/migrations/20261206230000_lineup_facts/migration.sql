-- Lineup facts: which players an event names, by the live data feed's ids, and the feed's
-- nationality for every lineup player.

-- AlterTable
ALTER TABLE "match_events" ADD COLUMN "player_external_ref" VARCHAR(60),
ADD COLUMN "related_player_external_ref" VARCHAR(60);

-- Events the feed stored before these columns existed already carry the ids in their own
-- identity, "type:minute:stoppage:team:player:related#n" (feed.mapping.ts, mapEvents), where
-- each player part is the provider's id when it gave one and the player's name otherwise.
-- Only an all-digit part is an id.
UPDATE "match_events"
SET "player_external_ref" = CASE
      WHEN split_part("external_ref", ':', 5) ~ '^[1-9][0-9]{0,9}$'
      THEN 'api-football:' || split_part("external_ref", ':', 5)
    END,
    "related_player_external_ref" = CASE
      WHEN split_part(split_part("external_ref", ':', 6), '#', 1) ~ '^[1-9][0-9]{0,9}$'
      THEN 'api-football:' || split_part(split_part("external_ref", ':', 6), '#', 1)
    END
WHERE "external_ref" IS NOT NULL
  AND array_length(string_to_array("external_ref", ':'), 1) = 6;

-- CreateTable
CREATE TABLE "feed_player_profiles" (
    "external_ref" VARCHAR(60) NOT NULL,
    "nationality" VARCHAR(80),
    "listed" BOOLEAN NOT NULL DEFAULT true,
    "checked_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "feed_player_profiles_pkey" PRIMARY KEY ("external_ref")
);
