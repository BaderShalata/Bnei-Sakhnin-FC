# packages/shared-types

**Not created yet.** This directory holds only this file.

The intent is types shared between the TypeScript applications (api, admin). Not a dumping
ground: if a type belongs to one app, it stays there.

**Nothing is shared today.** The admin declares its own view of every API response in
`apps/admin/src/lib/`, which means a field renamed in the API is caught by neither compiler
until someone opens the page. Largely the same gap `packages/api-contracts` describes, and
generating clients from the schema would close both.
