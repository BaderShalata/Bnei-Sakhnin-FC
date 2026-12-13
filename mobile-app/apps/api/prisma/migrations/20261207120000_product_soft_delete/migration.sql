-- Deleting a product from the shop: the row is kept (past orders, pickups and the stock
-- ledger all reach it through its variants) and marked deleted instead.
ALTER TABLE "products" ADD COLUMN "deleted_at" TIMESTAMPTZ(3);
