# packages/shared-types

**Not created yet.** This directory holds only this file.

The intent is types shared between the TypeScript applications (api, admin). Not a dumping
ground: if a type belongs to one app, it stays there.

**Nothing is shared today.** The admin declares its own view of every API response in
`apps/admin/src/lib/`, which means a field renamed in the API is caught by neither compiler
until someone opens the page.

`packages/api-contracts` now exists and generates types from the committed OpenAPI spec —
but the spec's responses are untyped (see that README), so the generated types cannot yet
replace the admin's hand-declared views. Once responses are modelled, prefer consuming the
generated contract over adding hand-written types here: this package is for the small set
of genuinely shared non-contract types, if any survive that migration.
