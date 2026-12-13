-- The reason a steward overrode the gate, and the rule that they must give one.
--
-- Separate from the migration that added the enum values because Postgres will not let them be
-- referenced until that one has committed.

ALTER TABLE "ticket_scans" ADD COLUMN "override_reason" VARCHAR(300);

-- An override with no reason is a gate nobody can review, which is the same as no gate.
ALTER TABLE "ticket_scans" ADD CONSTRAINT "ck_ticket_scans_override_reason" CHECK (
  "result" <> 'manual_override' OR length(btrim(coalesce("override_reason", ''))) >= 3
);

COMMENT ON COLUMN "ticket_scans"."override_reason" IS
  'Why a steward admitted somebody the system refused. Required for manual_override — an override nobody can review is the same as no gate.';
