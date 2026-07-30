-- Phase 5 — Commerce.
--
-- Pickup only for v1, deliberately. The plan's own risk table: "no fulfilment process exists
-- (Audit Q23) — resolve before starting; pickup-only is a valid, simpler v1." Shipping,
-- delivery pricing and VAT arithmetic are not built here, because building them against a
-- process the club has not decided on produces something an accountant has to unpick.

CREATE TYPE "ProductStatus" AS ENUM ('draft', 'active', 'archived');
CREATE TYPE "FulfilmentStatus" AS ENUM ('not_required', 'awaiting_pickup', 'collected', 'returned');
CREATE TYPE "StockMovementReason" AS ENUM ('received', 'sold', 'returned', 'adjustment', 'release');
CREATE TYPE "CouponKind" AS ENUM ('percentage', 'fixed_amount');

CREATE TABLE "product_categories" (
  "id"         UUID PRIMARY KEY,
  "slug"       VARCHAR(60) NOT NULL UNIQUE,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "is_active"  BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT now()
);

CREATE TABLE "product_category_translations" (
  "category_id" UUID NOT NULL REFERENCES "product_categories"("id") ON DELETE CASCADE,
  "locale"      VARCHAR(5) NOT NULL,
  "name"        VARCHAR(80) NOT NULL,
  PRIMARY KEY ("category_id", "locale")
);

CREATE TABLE "products" (
  "id"               UUID PRIMARY KEY,
  "slug"             VARCHAR(140) NOT NULL UNIQUE,
  "status"           "ProductStatus" NOT NULL DEFAULT 'draft',
  "category_id"      UUID REFERENCES "product_categories"("id") ON DELETE SET NULL,
  "from_price_minor" INTEGER NOT NULL,
  "currency"         CHAR(3) NOT NULL DEFAULT 'ILS',
  "image_asset_id"   UUID REFERENCES "media_assets"("id") ON DELETE SET NULL,
  "sort_order"       INTEGER NOT NULL DEFAULT 0,
  "created_at"       TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  "updated_at"       TIMESTAMPTZ(3) NOT NULL,

  CONSTRAINT "ck_products_price" CHECK ("from_price_minor" >= 0)
);
CREATE INDEX "idx_products_status" ON "products" ("status", "sort_order");

CREATE TABLE "product_translations" (
  "id"          UUID PRIMARY KEY,
  "product_id"  UUID NOT NULL REFERENCES "products"("id") ON DELETE CASCADE,
  "locale"      VARCHAR(5) NOT NULL,
  "name"        VARCHAR(120) NOT NULL,
  "description" VARCHAR(2000)
);
CREATE UNIQUE INDEX "uq_product_translations_locale" ON "product_translations" ("product_id", "locale");

CREATE TABLE "product_variants" (
  "id"          UUID PRIMARY KEY,
  "product_id"  UUID NOT NULL REFERENCES "products"("id") ON DELETE CASCADE,
  "sku"         VARCHAR(40) NOT NULL UNIQUE,
  "size"        VARCHAR(20),
  "colour"      VARCHAR(30),
  "price_minor" INTEGER NOT NULL,
  "currency"    CHAR(3) NOT NULL DEFAULT 'ILS',
  "on_hand"     INTEGER NOT NULL DEFAULT 0,
  "reserved"    INTEGER NOT NULL DEFAULT 0,
  "is_active"   BOOLEAN NOT NULL DEFAULT true,
  "created_at"  TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  "updated_at"  TIMESTAMPTZ(3) NOT NULL,

  -- The invariant the shop rests on, and the same shape as ticket inventory for the same
  -- reason: overselling the last shirt is a race, and a race is not closed by a check in a
  -- service that a second service, a script, or a retry can walk past.
  CONSTRAINT "ck_product_variants_stock" CHECK ("reserved" >= 0 AND "on_hand" >= "reserved"),
  CONSTRAINT "ck_product_variants_price" CHECK ("price_minor" >= 0)
);
CREATE INDEX "idx_product_variants_product" ON "product_variants" ("product_id");

CREATE TABLE "inventory_movements" (
  "id"            UUID PRIMARY KEY,
  "variant_id"    UUID NOT NULL REFERENCES "product_variants"("id") ON DELETE CASCADE,
  "delta"         INTEGER NOT NULL,
  "reason"        "StockMovementReason" NOT NULL,
  "on_hand_after" INTEGER NOT NULL,
  "order_id"      UUID,
  "actor_user_id" UUID REFERENCES "users"("id") ON DELETE SET NULL,
  "note"          VARCHAR(200),
  "created_at"    TIMESTAMPTZ(3) NOT NULL DEFAULT now(),

  -- A movement of nothing is a row that says nothing happened, which is worse than no row:
  -- it makes a ledger somebody has to read longer without making it more true.
  CONSTRAINT "ck_inventory_movements_delta" CHECK ("delta" <> 0),
  CONSTRAINT "ck_inventory_movements_after" CHECK ("on_hand_after" >= 0)
);
CREATE INDEX "idx_inventory_movements_variant" ON "inventory_movements" ("variant_id", "created_at");
CREATE INDEX "idx_inventory_movements_order" ON "inventory_movements" ("order_id");

-- Append-only, exactly like the loyalty ledger. A stock figure somebody can quietly rewrite
-- is not a figure anyone can reconcile against a shelf: when the ledger and the shelf
-- disagree, the ledger is the only thing that can say when they started to.
CREATE OR REPLACE FUNCTION trg_inventory_movements_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'inventory_movements is append-only: correct stock with an adjustment movement, never by editing history';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_inventory_movements_append_only"
  BEFORE UPDATE OR DELETE ON "inventory_movements"
  FOR EACH ROW EXECUTE FUNCTION trg_inventory_movements_append_only();

CREATE TABLE "carts" (
  "id"          UUID PRIMARY KEY,
  "user_id"     UUID UNIQUE REFERENCES "users"("id") ON DELETE CASCADE,
  "guest_token" VARCHAR(64) UNIQUE,
  "currency"    CHAR(3) NOT NULL DEFAULT 'ILS',
  "created_at"  TIMESTAMPTZ(3) NOT NULL DEFAULT now(),
  "updated_at"  TIMESTAMPTZ(3) NOT NULL,

  -- One or the other, never both and never neither. A cart belonging to a signed-in
  -- supporter *and* a guest token is a cart two people can reach.
  CONSTRAINT "ck_carts_owner" CHECK (
    ("user_id" IS NULL) <> ("guest_token" IS NULL)
  )
);

CREATE TABLE "cart_items" (
  "id"         UUID PRIMARY KEY,
  "cart_id"    UUID NOT NULL REFERENCES "carts"("id") ON DELETE CASCADE,
  "variant_id" UUID NOT NULL REFERENCES "product_variants"("id") ON DELETE CASCADE,
  "quantity"   INTEGER NOT NULL,

  CONSTRAINT "ck_cart_items_quantity" CHECK ("quantity" >= 1)
);
-- One row per variant, so adding the same shirt twice increments rather than duplicating.
CREATE UNIQUE INDEX "uq_cart_items_variant" ON "cart_items" ("cart_id", "variant_id");

CREATE TABLE "coupons" (
  "id"              UUID PRIMARY KEY,
  "code"            CITEXT NOT NULL UNIQUE,
  "kind"            "CouponKind" NOT NULL,
  "value"           INTEGER NOT NULL,
  "min_spend_minor" INTEGER NOT NULL DEFAULT 0,
  "starts_at"       TIMESTAMPTZ(3) NOT NULL,
  "ends_at"         TIMESTAMPTZ(3),
  "max_redemptions" INTEGER,
  "redeemed_count"  INTEGER NOT NULL DEFAULT 0,
  "once_per_user"   BOOLEAN NOT NULL DEFAULT true,
  "is_active"       BOOLEAN NOT NULL DEFAULT true,
  "created_at"      TIMESTAMPTZ(3) NOT NULL DEFAULT now(),

  -- A percentage over 100 pays the supporter to shop.
  CONSTRAINT "ck_coupons_value" CHECK (
    "value" > 0 AND ("kind" <> 'percentage' OR "value" <= 100)
  ),
  CONSTRAINT "ck_coupons_window" CHECK ("ends_at" IS NULL OR "ends_at" > "starts_at"),
  CONSTRAINT "ck_coupons_redemptions" CHECK (
    "max_redemptions" IS NULL OR "redeemed_count" <= "max_redemptions"
  )
);

CREATE TABLE "coupon_redemptions" (
  "id"         UUID PRIMARY KEY,
  "coupon_id"  UUID NOT NULL REFERENCES "coupons"("id") ON DELETE CASCADE,
  "user_id"    UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "order_id"   UUID NOT NULL UNIQUE,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT now()
);
-- The once-per-supporter rule, enforced by an index rather than by a read-then-write. Two
-- simultaneous checkouts with the same code are exactly how a read-then-write is beaten.
CREATE UNIQUE INDEX "uq_coupon_redemptions_user" ON "coupon_redemptions" ("coupon_id", "user_id");

-- --- Orders learn to carry merchandise -----------------------------------------------
--
-- One order table rather than two, because Phase 5 rests on reusing the payment path Phase 4
-- already proved: server-side pricing, an idempotent checkout, and a webhook that is the
-- thing which actually sells. A parallel commerce checkout would be a second place for a
-- double charge to live.

ALTER TABLE "orders"
  ADD COLUMN "discount_minor"    INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "coupon_id"         UUID REFERENCES "coupons"("id") ON DELETE SET NULL,
  ADD COLUMN "fulfilment_status" "FulfilmentStatus" NOT NULL DEFAULT 'not_required',
  ADD COLUMN "collected_at"      TIMESTAMPTZ(3);

ALTER TABLE "orders"
  ADD CONSTRAINT "ck_orders_discount" CHECK ("discount_minor" >= 0),
  -- Collected with no time is a handover nobody can investigate — the same rule as a used
  -- ticket, for the same reason.
  ADD CONSTRAINT "ck_orders_collected" CHECK (
    ("fulfilment_status" = 'collected') = ("collected_at" IS NOT NULL)
  );

CREATE INDEX "idx_orders_fulfilment" ON "orders" ("fulfilment_status");

ALTER TABLE "inventory_movements"
  ADD CONSTRAINT "inventory_movements_order_id_fkey"
  FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE SET NULL;

ALTER TABLE "coupon_redemptions"
  ADD CONSTRAINT "coupon_redemptions_order_id_fkey"
  FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE;

ALTER TABLE "order_items"
  ALTER COLUMN "ticket_type_id" DROP NOT NULL,
  ADD COLUMN "product_variant_id" UUID REFERENCES "product_variants"("id");

-- Exactly one. A line with both is a row nobody can price; a line with neither is a charge
-- for nothing.
ALTER TABLE "order_items"
  ADD CONSTRAINT "ck_order_items_subject" CHECK (
    ("ticket_type_id" IS NULL) <> ("product_variant_id" IS NULL)
  );
