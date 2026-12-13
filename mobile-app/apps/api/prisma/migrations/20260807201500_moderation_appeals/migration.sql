-- The appeal workflow — the Phase 6 deliverable that closes the moderation loop.
--
-- A supporter contests a moderation decision that targeted them; a moderator answers,
-- once. The unique constraint IS the policy: one appeal per decision per person, not a
-- channel to re-argue until a different moderator gives a different answer.
--
-- Deliberately a mutable table, unlike moderation_events: an appeal is a request moving
-- through states (open → upheld/overturned), not a record of something that happened.
-- The durable record lands in the audit log, and — when a decision is overturned — in
-- the moderation events the reversal itself writes (restore / lift_suspension).
--
-- The FK to moderation_events never blocks anything in practice: that table is
-- append-only at the database level, so the referenced row cannot be deleted anyway.

CREATE TYPE "AppealStatus" AS ENUM ('open', 'upheld', 'overturned');

CREATE TABLE "moderation_appeals" (
  "id"                  UUID PRIMARY KEY,

  -- Cascade: an appeal is the supporter's own request, and it goes with their account.
  "appellant_id"        UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,

  "moderation_event_id" UUID NOT NULL REFERENCES "moderation_events"("id"),

  -- The supporter's own words. Bounded because it is read by a person on a rota.
  "body"                VARCHAR(1000) NOT NULL,

  "status"              "AppealStatus" NOT NULL DEFAULT 'open',

  -- Written for the supporter, not the file: this is the reply they receive.
  "decision_note"       VARCHAR(1000),
  "decided_by_id"       UUID REFERENCES "users"("id"),
  "decided_at"          TIMESTAMPTZ(3),

  "created_at"          TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "moderation_appeals_moderation_event_id_appellant_id_key"
    UNIQUE ("moderation_event_id", "appellant_id")
);

-- The moderator's queue reads open-first by age; the supporter reads their own.
CREATE INDEX "moderation_appeals_status_created_at_idx"
  ON "moderation_appeals"("status", "created_at");
