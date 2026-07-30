-- Phase 4: ticketing.
--
-- The correctness lives in this file, not in the services above it. ARCHITECTURE §7.1 is
-- explicit: "the invariant is enforced by the database, so no application bug or race can
-- violate it." Everything here exists to make that sentence true.

CREATE TYPE "OrderStatus"   AS ENUM ('pending', 'paid', 'cancelled', 'refunded');
CREATE TYPE "PaymentStatus" AS ENUM ('pending', 'authorised', 'captured', 'failed', 'refunded');
CREATE TYPE "TicketStatus"  AS ENUM ('issued', 'used', 'void');

CREATE TABLE "ticket_types" (
  "id"             UUID PRIMARY KEY,
  "match_id"       UUID NOT NULL REFERENCES "matches"("id") ON DELETE CASCADE,
  "key"            VARCHAR(40) NOT NULL,
  "price_minor"    INTEGER NOT NULL,
  "currency"       CHAR(3) NOT NULL DEFAULT 'ILS',
  "capacity"       INTEGER NOT NULL,
  "held"           INTEGER NOT NULL DEFAULT 0,
  "sold"           INTEGER NOT NULL DEFAULT 0,
  "sales_close_at" TIMESTAMPTZ(3) NOT NULL,
  "max_per_user"   INTEGER NOT NULL DEFAULT 6,
  "created_at"     TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  "updated_at"     TIMESTAMPTZ(3) NOT NULL,

  -- THE invariant. Overselling a stadium is not a bug that produces a wrong number on a
  -- screen; it produces supporters at a gate with a valid ticket and nowhere to sit.
  CONSTRAINT "ck_ticket_types_inventory" CHECK ("held" + "sold" <= "capacity"),
  CONSTRAINT "ck_ticket_types_counters"  CHECK ("held" >= 0 AND "sold" >= 0 AND "capacity" >= 0),
  -- Free tickets are a decision somebody makes deliberately; a negative price is never one.
  CONSTRAINT "ck_ticket_types_price"     CHECK ("price_minor" >= 0),
  CONSTRAINT "ck_ticket_types_per_user"  CHECK ("max_per_user" >= 1)
);
CREATE UNIQUE INDEX "uq_ticket_types_match_key" ON "ticket_types" ("match_id", "key");

CREATE TABLE "ticket_type_translations" (
  "id"             UUID PRIMARY KEY,
  "ticket_type_id" UUID NOT NULL REFERENCES "ticket_types"("id") ON DELETE CASCADE,
  "locale"         VARCHAR(5) NOT NULL,
  "name"           VARCHAR(80) NOT NULL
);
CREATE UNIQUE INDEX "uq_ticket_type_translations_type_locale"
  ON "ticket_type_translations" ("ticket_type_id", "locale");

CREATE TABLE "ticket_holds" (
  "id"             UUID PRIMARY KEY,
  "ticket_type_id" UUID NOT NULL REFERENCES "ticket_types"("id") ON DELETE CASCADE,
  "user_id"        UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "quantity"       INTEGER NOT NULL,
  "expires_at"     TIMESTAMPTZ(3) NOT NULL,
  "released_at"    TIMESTAMPTZ(3),
  "converted_at"   TIMESTAMPTZ(3),
  "created_at"     TIMESTAMPTZ(3) NOT NULL DEFAULT now(),

  CONSTRAINT "ck_ticket_holds_quantity" CHECK ("quantity" >= 1),
  -- A hold cannot be both released and converted. If it ever is, the counters have been
  -- moved twice and the inventory is wrong in a way nothing else would reveal.
  CONSTRAINT "ck_ticket_holds_outcome" CHECK (
    "released_at" IS NULL OR "converted_at" IS NULL
  )
);
CREATE INDEX "idx_ticket_holds_type_expiry" ON "ticket_holds" ("ticket_type_id", "expires_at");
CREATE INDEX "idx_ticket_holds_user" ON "ticket_holds" ("user_id");

CREATE TABLE "orders" (
  "id"              UUID PRIMARY KEY,
  "user_id"         UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "status"          "OrderStatus" NOT NULL DEFAULT 'pending',
  "hold_id"         UUID UNIQUE REFERENCES "ticket_holds"("id") ON DELETE SET NULL,
  "total_minor"     INTEGER NOT NULL,
  "currency"        CHAR(3) NOT NULL DEFAULT 'ILS',
  "idempotency_key" VARCHAR(160) NOT NULL UNIQUE,
  "created_at"      TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  "updated_at"      TIMESTAMPTZ(3) NOT NULL,

  CONSTRAINT "ck_orders_total" CHECK ("total_minor" >= 0)
);
CREATE INDEX "idx_orders_user_created" ON "orders" ("user_id", "created_at");

CREATE TABLE "order_items" (
  "id"               UUID PRIMARY KEY,
  "order_id"         UUID NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
  "ticket_type_id"   UUID NOT NULL REFERENCES "ticket_types"("id"),
  "quantity"         INTEGER NOT NULL,
  "unit_price_minor" INTEGER NOT NULL,

  CONSTRAINT "ck_order_items_quantity" CHECK ("quantity" >= 1),
  CONSTRAINT "ck_order_items_price"    CHECK ("unit_price_minor" >= 0)
);
CREATE INDEX "idx_order_items_order" ON "order_items" ("order_id");

CREATE TABLE "payments" (
  "id"                 UUID PRIMARY KEY,
  "order_id"           UUID NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
  "status"             "PaymentStatus" NOT NULL DEFAULT 'pending',
  "amount_minor"       INTEGER NOT NULL,
  "currency"           CHAR(3) NOT NULL DEFAULT 'ILS',
  "provider"           VARCHAR(40) NOT NULL,
  "provider_reference" VARCHAR(120),
  "card_brand"         VARCHAR(20),
  "card_last_four"     CHAR(4),
  "created_at"         TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  "updated_at"         TIMESTAMPTZ(3) NOT NULL,

  CONSTRAINT "ck_payments_amount" CHECK ("amount_minor" >= 0)
);
CREATE INDEX "idx_payments_order" ON "payments" ("order_id");

CREATE TABLE "webhook_events" (
  "id"           UUID PRIMARY KEY,
  "provider"     VARCHAR(40) NOT NULL,
  "event_id"     VARCHAR(160) NOT NULL,
  "received_at"  TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  "processed_at" TIMESTAMPTZ(3)
);
-- The replay defence. A provider retrying a delivery is normal; issuing a second set of
-- tickets for it is not.
CREATE UNIQUE INDEX "uq_webhook_events_provider_event" ON "webhook_events" ("provider", "event_id");

CREATE TABLE "tickets" (
  "id"              UUID PRIMARY KEY,
  "order_id"        UUID NOT NULL REFERENCES "orders"("id") ON DELETE CASCADE,
  "ticket_type_id"  UUID NOT NULL REFERENCES "ticket_types"("id"),
  "user_id"         UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "status"          "TicketStatus" NOT NULL DEFAULT 'issued',
  "token_nonce"     VARCHAR(64) NOT NULL UNIQUE,
  "used_at"         TIMESTAMPTZ(3),
  "used_gate"       VARCHAR(40),
  "used_by_user_id" UUID,
  "created_at"      TIMESTAMPTZ(3) NOT NULL DEFAULT now(),

  -- A ticket marked used with no time is a scan nobody can investigate.
  CONSTRAINT "ck_tickets_used" CHECK (
    ("status" = 'used') = ("used_at" IS NOT NULL)
  )
);
CREATE INDEX "idx_tickets_order" ON "tickets" ("order_id");
CREATE INDEX "idx_tickets_user" ON "tickets" ("user_id");
