-- The stock ledger holds an order down, rather than quietly forgetting it.
--
-- `inventory_movements.order_id` was ON DELETE SET NULL, which is wrong twice over.
--
-- Practically: SET NULL performs an UPDATE on the referencing row, and the append-only
-- trigger refuses every UPDATE. Deleting an order that had moved stock therefore failed with
-- "inventory_movements is append-only: correct stock with an adjustment movement" — a true
-- sentence about the wrong subject, which tells whoever hit it nothing about what to do.
--
-- Substantively: a paid order that moved stock is a financial record. It should not be
-- deletable, and RESTRICT says so in the schema rather than leaving it to be discovered.
--
-- This is the same shape as `audit_logs` blocking the deletion of a user who has acted, and
-- it lands in the same open question — see CHANGELOG "Needs a human" on right-to-erasure.

ALTER TABLE "inventory_movements"
  DROP CONSTRAINT "inventory_movements_order_id_fkey";

ALTER TABLE "inventory_movements"
  ADD CONSTRAINT "inventory_movements_order_id_fkey"
  FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT;
