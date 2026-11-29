-- When the relay last tried to send this message.
--
-- The backoff was measured from `created_at`, which meant it only worked while the message
-- was younger than the longest wait (~96s). A message queued while the relay was down —
-- a deploy, a crash, a restart — was already an hour old on the first attempt, so every
-- subsequent wait was trivially satisfied and all five retries burned in twelve seconds.
-- Confirmed against the running stack before this column existed: an aged message went
-- retry=1 through retry=5 and `failed` across four polls, with no backoff at all.
--
-- That is precisely the moment backoff exists for. Everything is coming back at once and
-- SMTP is likely still recovering, and the message spends its entire retry budget in the
-- first fifteen seconds of the outage's recovery — then is marked `failed`, which is
-- terminal. For a verification email that means a supporter who registered during a deploy
-- can never use their account.
--
-- Nullable, and the relay falls back to `created_at` when it is null, so existing pending
-- rows behave exactly as before rather than being treated as never-attempted.
--
-- Written by hand rather than generated: `prisma migrate diff` compares the live database
-- against schema.prisma and reports anything added by raw SQL as drift, which is how an
-- earlier migration silently DROPped the full-text search columns.
ALTER TABLE "outbox_messages" ADD COLUMN "last_attempt_at" TIMESTAMPTZ(3);

-- The relay reads pending messages ordered by age; the partial index keeps that scan off
-- the published rows, which is where the volume accumulates.
CREATE INDEX IF NOT EXISTS "idx_outbox_messages_pending_attempt"
  ON "outbox_messages" ("last_attempt_at")
  WHERE "status" = 'pending';
