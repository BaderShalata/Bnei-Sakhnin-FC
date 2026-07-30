-- Wiring the membership benefits into the places they have to bite.
--
-- A benefit that is only printed on a card is a subscription the club cannot honour, and that
-- is a refund conversation rather than a feature. Two columns are needed for that:

-- 1. Ticket priority needs something to be early *relative to*.
--
-- `ticket_types` had a closing time and no opening time, so "on sale" meant "exists". A
-- priority window is a window before general sale, so general sale has to be a fact.
--
-- Nullable, and null means on sale now. A fixture whose window nobody filled in must not
-- silently stop selling — defaulting the other way would close sales by omission.
ALTER TABLE "ticket_types" ADD COLUMN "general_sale_at" TIMESTAMPTZ(3);

COMMENT ON COLUMN "ticket_types"."general_sale_at" IS
  'When everybody may buy. Members with a priority window may buy earlier. Null means on sale now — a fixture nobody configured must not stop selling by omission.';

ALTER TABLE "ticket_types" ADD CONSTRAINT "ck_ticket_types_sale_window" CHECK (
  "general_sale_at" IS NULL OR "general_sale_at" < "sales_close_at"
);

-- 2. A membership is bought through the same checkout as everything else.
--
-- Phase 5 established that orders carry both ticket and merchandise lines rather than there
-- being a second checkout, because a second checkout is a second place for a double charge to
-- live. A membership is a third kind of line, for the same reason: server-side pricing, an
-- idempotent key, and a signed webhook that is the thing which actually sells.
ALTER TABLE "order_items"
  ADD COLUMN "membership_tier_id" UUID REFERENCES "membership_tiers"("id");

ALTER TABLE "order_items" DROP CONSTRAINT "ck_order_items_subject";

-- Exactly one of the three. Written as a count rather than as chained inequalities, because
-- `(a IS NULL) <> (b IS NULL)` does not extend to three columns and the version that looks
-- like it does is wrong.
ALTER TABLE "order_items" ADD CONSTRAINT "ck_order_items_subject" CHECK (
  (("ticket_type_id" IS NOT NULL)::int
   + ("product_variant_id" IS NOT NULL)::int
   + ("membership_tier_id" IS NOT NULL)::int) = 1
);
