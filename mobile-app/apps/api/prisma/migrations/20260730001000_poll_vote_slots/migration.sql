-- One supporter could vote for every option in a single-select poll.
--
-- The unique index was (poll_id, user_id, option_id), which stops the same option twice and
-- nothing else. Confirmed against the running API: voting for player 1 and then player 3 in
-- a Man of the Match poll both succeeded. That is the plan's own acceptance criterion — "a
-- user votes once per poll; a second attempt is rejected server-side" — and it did not hold.
--
-- A service-side count before inserting would be a check-then-insert, which two requests
-- arriving together both pass. Slots make the database enforce it instead: each vote claims
-- slot 0..N-1 for its (poll, user), the service refuses a slot at or above what the poll
-- allows, and two concurrent first-votes both compute slot 0 so one of them loses on the
-- unique index. No lock, no window.
ALTER TABLE "poll_votes" ADD COLUMN "selection_slot" INTEGER NOT NULL DEFAULT 0;

-- Existing rows: each supporter's votes on a poll get consecutive slots by age, which is
-- the same order the service would have assigned.
WITH numbered AS (
  SELECT "id", row_number() OVER (
    PARTITION BY "poll_id", "user_id" ORDER BY "created_at", "id"
  ) - 1 AS slot
  FROM "poll_votes"
)
UPDATE "poll_votes" v SET "selection_slot" = n.slot FROM numbered n WHERE v."id" = n."id";

ALTER TABLE "poll_votes" ALTER COLUMN "selection_slot" DROP DEFAULT;
ALTER TABLE "poll_votes" ADD CONSTRAINT "ck_poll_votes_slot" CHECK ("selection_slot" >= 0);

CREATE UNIQUE INDEX "uq_poll_votes_poll_user_slot"
  ON "poll_votes" ("poll_id", "user_id", "selection_slot");
