-- Phase 3, first slice: polls and Man of the Match.
--
-- Written by hand rather than generated. `prisma migrate diff` compares the live database
-- against schema.prisma and reports anything added by raw SQL as drift — that is how an
-- earlier migration silently DROPped the full-text search columns and four indexes.

CREATE TYPE "PollType" AS ENUM ('motm', 'goal_of_month', 'opinion', 'lineup', 'design');
CREATE TYPE "PollStatus" AS ENUM ('draft', 'scheduled', 'open', 'closed');

CREATE TABLE "polls" (
  "id"             UUID PRIMARY KEY,
  "type"           "PollType"   NOT NULL,
  "status"         "PollStatus" NOT NULL DEFAULT 'draft',
  "match_id"       UUID REFERENCES "matches"("id") ON DELETE SET NULL,
  "multi_select"   BOOLEAN      NOT NULL DEFAULT FALSE,
  "max_selections" INTEGER      NOT NULL DEFAULT 1,
  "verified_only"  BOOLEAN      NOT NULL DEFAULT TRUE,
  "opens_at"       TIMESTAMPTZ(3) NOT NULL,
  "closes_at"      TIMESTAMPTZ(3) NOT NULL,
  "created_at"     TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  "updated_at"     TIMESTAMPTZ(3) NOT NULL,
  "deleted_at"     TIMESTAMPTZ(3),

  -- A poll that closes before it opens can never be voted in, and the failure would show up
  -- as "nobody voted" rather than as an error. Prisma cannot express this.
  CONSTRAINT "ck_polls_window" CHECK ("closes_at" > "opens_at"),
  -- maxSelections is meaningless below 1, and a single-select poll must not claim more.
  CONSTRAINT "ck_polls_max_selections" CHECK (
    "max_selections" >= 1 AND ("multi_select" OR "max_selections" = 1)
  )
);
CREATE INDEX "idx_polls_status_window" ON "polls" ("status", "opens_at", "closes_at");
CREATE INDEX "idx_polls_match" ON "polls" ("match_id");

CREATE TABLE "poll_translations" (
  "id"          UUID PRIMARY KEY,
  "poll_id"     UUID NOT NULL REFERENCES "polls"("id") ON DELETE CASCADE,
  "locale"      VARCHAR(5)   NOT NULL,
  "question"    VARCHAR(200) NOT NULL,
  "description" TEXT
);
CREATE UNIQUE INDEX "uq_poll_translations_poll_locale" ON "poll_translations" ("poll_id", "locale");

CREATE TABLE "poll_options" (
  "id"         UUID PRIMARY KEY,
  "poll_id"    UUID NOT NULL REFERENCES "polls"("id") ON DELETE CASCADE,
  "player_id"  UUID REFERENCES "players"("id") ON DELETE SET NULL,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "vote_count" INTEGER NOT NULL DEFAULT 0,

  -- A negative tally is not a smaller number, it is evidence the counter has drifted from
  -- poll_votes, which is the actual source of truth.
  CONSTRAINT "ck_poll_options_vote_count" CHECK ("vote_count" >= 0)
);
CREATE INDEX "idx_poll_options_poll_sort" ON "poll_options" ("poll_id", "sort_order");

CREATE TABLE "poll_option_translations" (
  "id"        UUID PRIMARY KEY,
  "option_id" UUID NOT NULL REFERENCES "poll_options"("id") ON DELETE CASCADE,
  "locale"    VARCHAR(5)   NOT NULL,
  "label"     VARCHAR(120) NOT NULL
);
CREATE UNIQUE INDEX "uq_poll_option_translations_option_locale"
  ON "poll_option_translations" ("option_id", "locale");

CREATE TABLE "poll_votes" (
  "id"         UUID PRIMARY KEY,
  "poll_id"    UUID NOT NULL REFERENCES "polls"("id") ON DELETE CASCADE,
  "option_id"  UUID NOT NULL REFERENCES "poll_options"("id") ON DELETE CASCADE,
  "user_id"    UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT now()
);

-- The database, not the service, is what makes "one vote per person per option" true. A
-- service check alone loses to two requests arriving at once, which is exactly what a
-- man-of-the-match poll gets on the final whistle.
CREATE UNIQUE INDEX "uq_poll_votes_poll_user_option" ON "poll_votes" ("poll_id", "user_id", "option_id");
CREATE INDEX "idx_poll_votes_poll_user" ON "poll_votes" ("poll_id", "user_id");
