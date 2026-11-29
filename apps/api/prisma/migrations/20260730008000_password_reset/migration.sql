-- Password reset.
--
-- Flagged as a launch blocker since Phase 1 and not built until now: a supporter who forgot
-- their password had no way back into their account at all, and the club had no answer other
-- than making one by hand.
--
-- A separate table rather than two more columns on `users`, for three reasons:
--
-- 1. **Requesting again must invalidate the last link.** With a column that is an overwrite,
--    which silently makes the older email dead — fine — but leaves no record of how many were
--    asked for, which is the signal that somebody else is trying to take the account.
-- 2. **Used and expired are different**, and both need to be visible afterwards. A token that
--    was used is an account that changed hands; one that expired is somebody who was slow.
-- 3. It keeps the reset lifecycle off the row that every authenticated request reads.

CREATE TABLE "password_reset_tokens" (
  "id"         UUID PRIMARY KEY,
  "user_id"    UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,

  -- SHA-256 hex, like the verification token and the refresh token. A database leak must not
  -- yield a working reset link — which would be worse than a leaked password hash, because it
  -- needs no cracking.
  "token_hash" CHAR(64) NOT NULL UNIQUE,

  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "used_at"    TIMESTAMPTZ(3),

  -- Recorded for the security email that follows a reset: "this was requested from…". Not for
  -- rate limiting, which is per-account and per-address.
  "requested_ip" VARCHAR(45),

  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT now(),

  CONSTRAINT "ck_password_reset_window" CHECK ("expires_at" > "created_at")
);

CREATE INDEX "idx_password_reset_user" ON "password_reset_tokens" ("user_id", "created_at");

-- One live token per supporter.
--
-- Requesting a second link invalidates the first — which is what a supporter expects, and what
-- stops a stack of valid links accumulating in an inbox somebody else may later reach. Partial,
-- so Prisma cannot see it and `verify-schema.ts` has to.
CREATE UNIQUE INDEX "uq_password_reset_live" ON "password_reset_tokens" ("user_id")
  WHERE "used_at" IS NULL;
