-- Phase 6 — Community.
--
-- Behind a feature flag, off by default. The plan is explicit: "do not launch without named
-- moderators and a rota. Flag stays off until staffed." The moderation capacity is built here
-- *before* the thing that needs moderating is switched on, which is the opposite order to the
-- one that usually happens.

CREATE TYPE "CommunityStatus" AS ENUM ('visible', 'hidden', 'removed');
CREATE TYPE "ReportReason" AS ENUM ('spam', 'abuse', 'hate', 'harassment', 'violence', 'illegal', 'other');
CREATE TYPE "ReportStatus" AS ENUM ('open', 'actioned', 'dismissed');
CREATE TYPE "ModerationAction" AS ENUM ('hide', 'remove', 'restore', 'suspend', 'lift_suspension', 'dismiss_report');

CREATE TABLE "posts" (
  "id"             UUID PRIMARY KEY,
  "author_id"      UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "body"           VARCHAR(2000) NOT NULL,
  "status"         "CommunityStatus" NOT NULL DEFAULT 'visible',
  "hidden_reason"  VARCHAR(200),
  "is_official"    BOOLEAN NOT NULL DEFAULT false,
  "pinned_at"      TIMESTAMPTZ(3),
  "image_asset_id" UUID REFERENCES "media_assets"("id") ON DELETE SET NULL,
  "match_id"       UUID REFERENCES "matches"("id") ON DELETE SET NULL,
  "like_count"     INTEGER NOT NULL DEFAULT 0,
  "comment_count"  INTEGER NOT NULL DEFAULT 0,
  "report_count"   INTEGER NOT NULL DEFAULT 0,
  "body_hash"      CHAR(64) NOT NULL,
  "created_at"     TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  "updated_at"     TIMESTAMPTZ(3) NOT NULL,
  "edited_at"      TIMESTAMPTZ(3),

  -- An empty post is not a post. Checked here as well as in the DTO because a blank one that
  -- reaches the feed is a row a moderator has to deal with for no reason.
  CONSTRAINT "ck_posts_body" CHECK (length(btrim("body")) > 0),
  -- A takedown with no reason is one nobody can defend weeks later, in front of somebody who
  -- disagrees with it. Same shape as the scanner-device revocation rule.
  CONSTRAINT "ck_posts_hidden_reason" CHECK (
    "status" = 'visible' OR "hidden_reason" IS NOT NULL
  ),
  CONSTRAINT "ck_posts_counters" CHECK (
    "like_count" >= 0 AND "comment_count" >= 0 AND "report_count" >= 0
  )
);
CREATE INDEX "idx_posts_feed" ON "posts" ("status", "pinned_at", "created_at");
CREATE INDEX "idx_posts_author" ON "posts" ("author_id", "created_at");
CREATE INDEX "idx_posts_match" ON "posts" ("match_id", "created_at");
-- The duplicate check: the same supporter, the same words, recently. An index rather than a
-- scan, because it runs on every post at the moment the feed is busiest.
CREATE INDEX "idx_posts_duplicate" ON "posts" ("author_id", "body_hash", "created_at");

CREATE TABLE "post_likes" (
  "post_id"    UUID NOT NULL REFERENCES "posts"("id") ON DELETE CASCADE,
  "user_id"    UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  -- One like per supporter, by the primary key rather than by a check somebody can race.
  PRIMARY KEY ("post_id", "user_id")
);

CREATE TABLE "comments" (
  "id"            UUID PRIMARY KEY,
  "post_id"       UUID NOT NULL REFERENCES "posts"("id") ON DELETE CASCADE,
  "author_id"     UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "parent_id"     UUID REFERENCES "comments"("id") ON DELETE CASCADE,
  "body"          VARCHAR(1000) NOT NULL,
  "status"        "CommunityStatus" NOT NULL DEFAULT 'visible',
  "hidden_reason" VARCHAR(200),
  "like_count"    INTEGER NOT NULL DEFAULT 0,
  "report_count"  INTEGER NOT NULL DEFAULT 0,
  "created_at"    TIMESTAMPTZ(3) NOT NULL DEFAULT now(),

  CONSTRAINT "ck_comments_body" CHECK (length(btrim("body")) > 0),
  CONSTRAINT "ck_comments_hidden_reason" CHECK (
    "status" = 'visible' OR "hidden_reason" IS NOT NULL
  ),
  CONSTRAINT "ck_comments_counters" CHECK ("like_count" >= 0 AND "report_count" >= 0)
);
CREATE INDEX "idx_comments_post" ON "comments" ("post_id", "created_at");
CREATE INDEX "idx_comments_author" ON "comments" ("author_id", "created_at");

-- One level of reply, not a tree.
--
-- A thread that nests without limit is unreadable on a phone and unmoderatable at any depth:
-- hiding a comment forty levels down leaves the forty above it referring to something nobody
-- can see. Enforced by a trigger because a CHECK cannot look at another row.
CREATE OR REPLACE FUNCTION trg_comments_single_level() RETURNS trigger AS $$
BEGIN
  IF NEW."parent_id" IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM "comments" WHERE "id" = NEW."parent_id" AND "parent_id" IS NOT NULL
    ) THEN
      RAISE EXCEPTION 'comments nest one level only: reply to the comment, not to the reply';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_comments_single_level"
  BEFORE INSERT OR UPDATE ON "comments"
  FOR EACH ROW EXECUTE FUNCTION trg_comments_single_level();

CREATE TABLE "comment_likes" (
  "comment_id" UUID NOT NULL REFERENCES "comments"("id") ON DELETE CASCADE,
  "user_id"    UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  PRIMARY KEY ("comment_id", "user_id")
);

CREATE TABLE "content_reports" (
  "id"          UUID PRIMARY KEY,
  "reporter_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "post_id"     UUID REFERENCES "posts"("id") ON DELETE CASCADE,
  "comment_id"  UUID REFERENCES "comments"("id") ON DELETE CASCADE,
  "reason"      "ReportReason" NOT NULL,
  "detail"      VARCHAR(500),
  "status"      "ReportStatus" NOT NULL DEFAULT 'open',
  "resolved_at" TIMESTAMPTZ(3),
  "resolved_by" UUID REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at"  TIMESTAMPTZ(3) NOT NULL DEFAULT now(),

  -- Exactly one subject. A report about both is a row nobody can act on; a report about
  -- neither is a row nobody can read.
  CONSTRAINT "ck_content_reports_subject" CHECK (
    ("post_id" IS NULL) <> ("comment_id" IS NULL)
  ),
  -- A resolved report with no resolver is one nobody can ask about.
  CONSTRAINT "ck_content_reports_resolution" CHECK (
    ("status" = 'open') = ("resolved_at" IS NULL)
  )
);
CREATE INDEX "idx_content_reports_queue" ON "content_reports" ("status", "created_at");

-- One report per supporter per item. Reporting the same post ten times is not ten reports —
-- it is one supporter, and counting it ten times would let a small group push anything to the
-- top of the moderation queue. Two partial indexes, because a single one over a nullable pair
-- would not constrain either.
CREATE UNIQUE INDEX "uq_content_reports_post"
  ON "content_reports" ("reporter_id", "post_id") WHERE "post_id" IS NOT NULL;
CREATE UNIQUE INDEX "uq_content_reports_comment"
  ON "content_reports" ("reporter_id", "comment_id") WHERE "comment_id" IS NOT NULL;

CREATE TABLE "user_blocks" (
  "blocker_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "blocked_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT now(),

  PRIMARY KEY ("blocker_id", "blocked_id"),
  -- Blocking yourself is a mistake with a confusing outcome: an empty feed nobody can explain.
  CONSTRAINT "ck_user_blocks_not_self" CHECK ("blocker_id" <> "blocked_id")
);
CREATE INDEX "idx_user_blocks_blocked" ON "user_blocks" ("blocked_id");

CREATE TABLE "moderation_events" (
  "id"             UUID PRIMARY KEY,
  "moderator_id"   UUID NOT NULL REFERENCES "users"("id"),
  "action"         "ModerationAction" NOT NULL,
  "post_id"        UUID REFERENCES "posts"("id") ON DELETE SET NULL,
  "comment_id"     UUID REFERENCES "comments"("id") ON DELETE SET NULL,
  "target_user_id" UUID REFERENCES "users"("id") ON DELETE SET NULL,
  "reason"         VARCHAR(300) NOT NULL,
  "note"           VARCHAR(1000),
  "created_at"     TIMESTAMPTZ(3) NOT NULL DEFAULT now(),

  CONSTRAINT "ck_moderation_events_reason" CHECK (length(btrim("reason")) >= 3)
);
CREATE INDEX "idx_moderation_events_time" ON "moderation_events" ("created_at");
CREATE INDEX "idx_moderation_events_target" ON "moderation_events" ("target_user_id", "created_at");

-- Append-only. This is the record that answers "who took this down and on what grounds" weeks
-- later, in front of somebody who disagrees with it — the same rule as the audit log and the
-- loyalty and stock ledgers.
CREATE OR REPLACE FUNCTION trg_moderation_events_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'moderation_events is append-only: record a new action, never edit history';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_moderation_events_append_only"
  BEFORE UPDATE OR DELETE ON "moderation_events"
  FOR EACH ROW EXECUTE FUNCTION trg_moderation_events_append_only();

CREATE TABLE "community_suspensions" (
  "id"            UUID PRIMARY KEY,
  "user_id"       UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "until"         TIMESTAMPTZ(3),
  "reason"        VARCHAR(300) NOT NULL,
  "created_by_id" UUID NOT NULL REFERENCES "users"("id"),
  "lifted_at"     TIMESTAMPTZ(3),
  "lifted_by_id"  UUID,
  "created_at"    TIMESTAMPTZ(3) NOT NULL DEFAULT now(),

  CONSTRAINT "ck_community_suspensions_reason" CHECK (length(btrim("reason")) >= 3),
  CONSTRAINT "ck_community_suspensions_window" CHECK ("until" IS NULL OR "until" > "created_at")
);
CREATE INDEX "idx_community_suspensions_user" ON "community_suspensions" ("user_id", "lifted_at");

-- One live suspension per supporter. Without this, two moderators acting on the same report
-- produce two overlapping suspensions and lifting one leaves the other in place — which reads
-- to the supporter as a ban nobody will admit to.
CREATE UNIQUE INDEX "uq_community_suspensions_active"
  ON "community_suspensions" ("user_id") WHERE "lifted_at" IS NULL;

CREATE TABLE "blocked_words" (
  "id"         UUID PRIMARY KEY,
  "word"       CITEXT NOT NULL UNIQUE,
  -- `block` refuses the post; `flag` publishes it and reports it for review. One list cannot
  -- do both jobs, and forcing the choice means either over-blocking or under-moderating.
  "severity"   VARCHAR(10) NOT NULL DEFAULT 'flag',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT now(),

  CONSTRAINT "ck_blocked_words_severity" CHECK ("severity" IN ('block', 'flag'))
);
