-- Phase 3, second slice: predictions and the loyalty ledger.

CREATE TYPE "PredictionRoundStatus" AS ENUM ('draft', 'open', 'locked', 'scored');
CREATE TYPE "PredictionQuestionType" AS ENUM ('exact_score', 'winner', 'total_goals');

CREATE TABLE "prediction_rules" (
  "id"           UUID PRIMARY KEY,
  "version"      INTEGER NOT NULL UNIQUE,
  "rules"        JSONB   NOT NULL,
  "is_immutable" BOOLEAN NOT NULL DEFAULT FALSE,
  "created_at"   TIMESTAMPTZ(3) NOT NULL DEFAULT now()
);

-- Rules a round has been judged under can never be edited again. Without this the guard
-- lives only in a service, and a rules change made through psql or a future admin screen
-- would silently rewrite what a past round paid out — which is the one thing the versioned
-- snapshot exists to prevent.
CREATE OR REPLACE FUNCTION "prediction_rules_immutable"() RETURNS trigger AS $$
BEGIN
  IF OLD."is_immutable" AND (
    NEW."rules" IS DISTINCT FROM OLD."rules" OR NEW."version" IS DISTINCT FROM OLD."version"
  ) THEN
    RAISE EXCEPTION 'prediction_rules version % is immutable: it has already scored a round. Create a new version instead.', OLD."version";
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_prediction_rules_immutable"
  BEFORE UPDATE ON "prediction_rules"
  FOR EACH ROW EXECUTE FUNCTION "prediction_rules_immutable"();

CREATE TABLE "prediction_rounds" (
  "id"          UUID PRIMARY KEY,
  "season_id"   UUID REFERENCES "seasons"("id") ON DELETE SET NULL,
  "label"       VARCHAR(80) NOT NULL,
  "status"      "PredictionRoundStatus" NOT NULL DEFAULT 'draft',
  "opens_at"    TIMESTAMPTZ(3) NOT NULL,
  "deadline_at" TIMESTAMPTZ(3) NOT NULL,
  "rules_id"    UUID NOT NULL REFERENCES "prediction_rules"("id"),
  "created_at"  TIMESTAMPTZ(3) NOT NULL DEFAULT now(),

  CONSTRAINT "ck_prediction_rounds_window" CHECK ("deadline_at" > "opens_at")
);
CREATE INDEX "idx_prediction_rounds_status_deadline" ON "prediction_rounds" ("status", "deadline_at");

CREATE TABLE "prediction_questions" (
  "id"             UUID PRIMARY KEY,
  "round_id"       UUID NOT NULL REFERENCES "prediction_rounds"("id") ON DELETE CASCADE,
  "match_id"       UUID NOT NULL REFERENCES "matches"("id") ON DELETE CASCADE,
  "type"           "PredictionQuestionType" NOT NULL,
  "correct_answer" JSONB,
  "resolved_at"    TIMESTAMPTZ(3)
);
CREATE INDEX "idx_prediction_questions_round" ON "prediction_questions" ("round_id");

CREATE TABLE "prediction_answers" (
  "id"             UUID PRIMARY KEY,
  "question_id"    UUID NOT NULL REFERENCES "prediction_questions"("id") ON DELETE CASCADE,
  "user_id"        UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "answer"         JSONB NOT NULL,
  "points_awarded" INTEGER,
  "scored_at"      TIMESTAMPTZ(3),
  "created_at"     TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  "updated_at"     TIMESTAMPTZ(3) NOT NULL
);
CREATE UNIQUE INDEX "uq_prediction_answers_question_user" ON "prediction_answers" ("question_id", "user_id");
CREATE INDEX "idx_prediction_answers_user" ON "prediction_answers" ("user_id");

CREATE TABLE "loyalty_transactions" (
  "id"                 UUID PRIMARY KEY,
  "user_id"            UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "points"             INTEGER NOT NULL,
  "balance_after"      INTEGER NOT NULL,
  "reason"             VARCHAR(60) NOT NULL,
  "source_entity_type" VARCHAR(40),
  "source_entity_id"   UUID,
  "idempotency_key"    VARCHAR(160) NOT NULL UNIQUE,
  "created_at"         TIMESTAMPTZ(3) NOT NULL DEFAULT now(),

  -- A balance cannot go negative. Points are earned, and a bug that spends more than a
  -- supporter has should fail loudly rather than leave them owing the club.
  CONSTRAINT "ck_loyalty_balance_after" CHECK ("balance_after" >= 0)
);
CREATE INDEX "idx_loyalty_transactions_user_created" ON "loyalty_transactions" ("user_id", "created_at");

-- The ledger is append-only, for the same reason audit_logs is: a balance you can quietly
-- rewrite is not a balance anyone can be shown. Corrections are new rows with negative
-- points, which leave the history intact.
CREATE OR REPLACE FUNCTION "loyalty_transactions_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'loyalty_transactions is append-only: % is not permitted. Correct a mistake by appending a reversing entry.', TG_OP;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_loyalty_transactions_append_only"
  BEFORE UPDATE OR DELETE ON "loyalty_transactions"
  FOR EACH ROW EXECUTE FUNCTION "loyalty_transactions_append_only"();

CREATE TABLE "loyalty_accounts" (
  "id"         UUID PRIMARY KEY,
  "user_id"    UUID NOT NULL UNIQUE REFERENCES "users"("id") ON DELETE CASCADE,
  "balance"    INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ(3) NOT NULL,

  CONSTRAINT "ck_loyalty_accounts_balance" CHECK ("balance" >= 0)
);
CREATE INDEX "idx_loyalty_accounts_balance" ON "loyalty_accounts" ("balance" DESC);
