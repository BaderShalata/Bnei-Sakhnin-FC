-- An append-only record must not hold a foreign key to the thing it describes.
--
-- `moderation_events.post_id` and `.comment_id` were ON DELETE SET NULL. SET NULL is an
-- UPDATE on the referencing row, and the append-only trigger refuses every UPDATE — so
-- deleting a post that had ever been moderated failed with "moderation_events is append-only:
-- record a new action, never edit history". A true sentence about the wrong subject, and it
-- meant a supporter could not delete their own post once a moderator had looked at it.
--
-- RESTRICT would have been worse: it makes the moderation record a reason a supporter cannot
-- remove their own words, which is precisely backwards.
--
-- So the record stands alone. It already carries everything it needs to be read years later —
-- who acted, on whom, when, on what grounds, and the body of what was actioned is in the
-- audit log. The content id is kept as a plain column so a decision can still be traced to a
-- row that may no longer exist, which is exactly what "the record survives the content" means.
--
-- Same shape as the stock ledger's RESTRICT, arrived at from the opposite direction: there the
-- referenced row is a financial record that must not be deletable, here it is a supporter's
-- own words that must be.

ALTER TABLE "moderation_events" DROP CONSTRAINT "moderation_events_post_id_fkey";
ALTER TABLE "moderation_events" DROP CONSTRAINT "moderation_events_comment_id_fkey";

COMMENT ON COLUMN "moderation_events"."post_id" IS
  'The post this decision was about. Deliberately not a foreign key: the record outlives the content, and a supporter deleting their own post must not be blocked by it.';
COMMENT ON COLUMN "moderation_events"."comment_id" IS
  'The comment this decision was about. Deliberately not a foreign key — see post_id.';
