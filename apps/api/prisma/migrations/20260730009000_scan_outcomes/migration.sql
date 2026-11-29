-- Two more things a gate can decide.
--
-- Alone in its own migration, deliberately. Postgres refuses to *use* a new enum value in the
-- same transaction that adds it — "new enum values must be committed before they can be used"
-- — and Prisma runs each migration in one transaction. The CHECK that depends on these lands
-- in the next migration for exactly that reason.
--
-- `refunded`: the order was refunded. Distinct from `already_used`, because "already used"
-- starts an argument with somebody who has never been through a turnstile, when the true
-- answer is "this was refunded" and the next action is the ticket office rather than a
-- steward's judgement.
--
-- `manual_override`: a steward let somebody in that the system refused. A gate that cannot be
-- overridden is one that gets bypassed by propping a door open, which leaves no record at all.

ALTER TYPE "ScanResult" ADD VALUE IF NOT EXISTS 'refunded';
ALTER TYPE "ScanResult" ADD VALUE IF NOT EXISTS 'manual_override';
