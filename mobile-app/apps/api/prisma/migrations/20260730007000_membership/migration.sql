-- Phase 7 — membership and season tickets.
--
-- Fantasy is deliberately absent. The plan: "not started until match, player, and statistics
-- data has been stable for a full season segment." That has not happened.
--
-- What makes a membership real is that its benefits are *enforced* — the loyalty multiplier
-- when points are awarded, the shop discount at checkout, the priority window when a hold is
-- taken. A tier whose benefits are only printed on a card is a subscription the club cannot
-- honour, and that is a refund conversation rather than a feature.

CREATE TYPE "MembershipStatus" AS ENUM ('active', 'expired', 'cancelled');

CREATE TABLE "membership_tiers" (
  "id"                     UUID PRIMARY KEY,
  "key"                    VARCHAR(40) NOT NULL UNIQUE,
  "price_minor"            INTEGER NOT NULL,
  "currency"               CHAR(3) NOT NULL DEFAULT 'ILS',
  "duration_days"          INTEGER NOT NULL DEFAULT 365,
  -- Hundredths, so 150 is ×1.5. A float multiplier applied to an integer ledger is how a
  -- balance stops reconciling — the loyalty table is agorot-shaped for the same reason.
  "loyalty_multiplier_bps" INTEGER NOT NULL DEFAULT 100,
  "shop_discount_percent"  INTEGER NOT NULL DEFAULT 0,
  "ticket_priority_hours"  INTEGER NOT NULL DEFAULT 0,
  "allows_season_ticket"   BOOLEAN NOT NULL DEFAULT false,
  "sort_order"             INTEGER NOT NULL DEFAULT 0,
  "is_active"              BOOLEAN NOT NULL DEFAULT true,
  "created_at"             TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  "updated_at"             TIMESTAMPTZ(3) NOT NULL,

  CONSTRAINT "ck_membership_tiers_price" CHECK ("price_minor" >= 0),
  CONSTRAINT "ck_membership_tiers_duration" CHECK ("duration_days" > 0),
  -- A multiplier below 1 would make membership cost points, and one above 5 is a typo with a
  -- ledger on the other end of it.
  CONSTRAINT "ck_membership_tiers_multiplier" CHECK (
    "loyalty_multiplier_bps" >= 100 AND "loyalty_multiplier_bps" <= 500
  ),
  -- 100% off is a free shop, which is not a membership benefit anybody intends to configure.
  CONSTRAINT "ck_membership_tiers_discount" CHECK (
    "shop_discount_percent" >= 0 AND "shop_discount_percent" <= 50
  ),
  CONSTRAINT "ck_membership_tiers_priority" CHECK (
    "ticket_priority_hours" >= 0 AND "ticket_priority_hours" <= 720
  )
);

CREATE TABLE "membership_tier_translations" (
  "id"          UUID PRIMARY KEY,
  "tier_id"     UUID NOT NULL REFERENCES "membership_tiers"("id") ON DELETE CASCADE,
  "locale"      VARCHAR(5) NOT NULL,
  "name"        VARCHAR(80) NOT NULL,
  "description" VARCHAR(1000)
);
CREATE UNIQUE INDEX "uq_membership_tier_translations_locale"
  ON "membership_tier_translations" ("tier_id", "locale");

CREATE TABLE "memberships" (
  "id"                  UUID PRIMARY KEY,
  "user_id"             UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "tier_id"             UUID NOT NULL REFERENCES "membership_tiers"("id"),
  "status"              "MembershipStatus" NOT NULL DEFAULT 'active',
  -- Quoted on the phone and printed on the card. Not the row id: a database identifier on
  -- something a supporter reads out is an invitation to guess the next one.
  "card_number"         VARCHAR(20) NOT NULL UNIQUE,
  "starts_at"           TIMESTAMPTZ(3) NOT NULL,
  "ends_at"             TIMESTAMPTZ(3) NOT NULL,
  "order_id"            UUID UNIQUE REFERENCES "orders"("id") ON DELETE SET NULL,
  "renewal_reminded_at" TIMESTAMPTZ(3),
  "cancelled_at"        TIMESTAMPTZ(3),
  "created_at"          TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  "updated_at"          TIMESTAMPTZ(3) NOT NULL,

  CONSTRAINT "ck_memberships_window" CHECK ("ends_at" > "starts_at"),
  -- A cancelled membership with no time is one nobody can investigate — the same rule as a
  -- used ticket and a collected order.
  CONSTRAINT "ck_memberships_cancelled" CHECK (
    ("status" = 'cancelled') = ("cancelled_at" IS NOT NULL)
  )
);
CREATE INDEX "idx_memberships_user" ON "memberships" ("user_id", "status");
CREATE INDEX "idx_memberships_expiry" ON "memberships" ("status", "ends_at");

-- One active membership per supporter.
--
-- Same shape as the community suspension rule, for the same reason: two overlapping ones mean
-- cancelling the first leaves the second, and the supporter is being charged for something
-- nobody can see.
CREATE UNIQUE INDEX "uq_memberships_active" ON "memberships" ("user_id")
  WHERE "status" = 'active';

CREATE TABLE "season_tickets" (
  "id"              UUID PRIMARY KEY,
  "user_id"         UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "membership_id"   UUID NOT NULL REFERENCES "memberships"("id") ON DELETE CASCADE,
  "season_id"       UUID NOT NULL REFERENCES "seasons"("id") ON DELETE CASCADE,
  "ticket_type_key" VARCHAR(40) NOT NULL,
  "issued_count"    INTEGER NOT NULL DEFAULT 0,
  "created_at"      TIMESTAMPTZ(3) NOT NULL DEFAULT now(),

  CONSTRAINT "ck_season_tickets_issued" CHECK ("issued_count" >= 0)
);
-- One season ticket per supporter per season.
CREATE UNIQUE INDEX "uq_season_tickets_user_season" ON "season_tickets" ("user_id", "season_id");
