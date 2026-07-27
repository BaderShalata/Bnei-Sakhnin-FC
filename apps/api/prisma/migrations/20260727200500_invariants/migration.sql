-- Invariants Prisma cannot express, enforced by the database so no application bug,
-- race, or forgotten call site can violate them.
-- See docs/DATABASE_ERD.md §1 and docs/ARCHITECTURE.md §6.1.

-- 1. A user must be reachable by at least one identifier.
--    Both columns are nullable because sign-up may be phone-only or Apple-relay-only,
--    but "neither" is never valid.
ALTER TABLE users
  ADD CONSTRAINT chk_users_has_identifier
  CHECK (email IS NOT NULL OR phone IS NOT NULL);

-- 2. Rollout percentage is a percentage.
ALTER TABLE feature_flags
  ADD CONSTRAINT chk_feature_flags_rollout_range
  CHECK (rollout_percentage BETWEEN 0 AND 100);

-- 3. audit_logs is append-only.
--
--    An audit log the application can rewrite is not an audit log. A trigger is used
--    rather than only revoking privileges, because privileges are environment
--    configuration that drifts, while the trigger travels with the schema.
CREATE OR REPLACE FUNCTION audit_logs_append_only()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only: % is not permitted', TG_OP
    USING HINT = 'Correct a mistaken entry by appending a new record, never by editing history.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_audit_logs_no_update
  BEFORE UPDATE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION audit_logs_append_only();

CREATE TRIGGER trg_audit_logs_no_delete
  BEFORE DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION audit_logs_append_only();

-- 4. consent_records is append-only for the same reason: withdrawal is a new row with
--    granted = false, never an edit. The history of what a user agreed to, and when, is
--    the entire point of the table.
CREATE TRIGGER trg_consent_records_no_update
  BEFORE UPDATE ON consent_records
  FOR EACH ROW EXECUTE FUNCTION audit_logs_append_only();

CREATE TRIGGER trg_consent_records_no_delete
  BEFORE DELETE ON consent_records
  FOR EACH ROW EXECUTE FUNCTION audit_logs_append_only();
