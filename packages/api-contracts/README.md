# packages/api-contracts

**Not created yet.** This directory holds only this file.

The intent is an OpenAPI specification with generated clients, so the contract is the source
of truth rather than each client guessing at it.

**Today both clients are hand-written**: `apps/mobile/lib/core/api/api_client.dart` and
`apps/admin/src/lib/api-client.ts`. The API does publish a schema — `/api/docs` outside
production — so generating from it is a matter of doing the work, not of building anything
new first.

Until then, a change to a response shape has to be made in three places by hand, and
nothing detects it if one is missed. That is the cost this package exists to remove.
