# packages/shared-config

**Not created yet.** This directory holds only this file.

The intent is shared ESLint, Prettier and tsconfig bases so the workspaces cannot drift.

Where each of those actually lives today:

| Concern            | Where it is                                                     |
| ------------------ | --------------------------------------------------------------- |
| ESLint (API)       | `apps/api/eslint.config.mjs`                                    |
| ESLint (admin)     | `apps/admin/eslint.config.mjs`                                  |
| Prettier           | `.prettierrc.json` and `.prettierignore` at the repository root |
| tsconfig           | one per workspace, no shared base                               |
| Environment schema | `apps/api/src/config/env.ts`                                    |

The drift this package would prevent is real and has already happened once: the API had a
`lint` script and no ESLint configuration at all, which nothing noticed because no CI job
ran it.

Environment validation is worth keeping wherever it ends up living. It runs at boot and
**refuses to start on a missing or malformed variable** — failing at deploy time beats
failing at 3 a.m. on match day.
