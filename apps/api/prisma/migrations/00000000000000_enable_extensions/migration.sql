-- Extensions required by the schema.
--
-- citext backs User.email so that Fan@example.com and fan@example.com are the same
-- account. Doing this in the database rather than by lower-casing in application code
-- means no call site can forget.
CREATE EXTENSION IF NOT EXISTS citext;
