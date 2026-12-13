# packages/shared-config

Shared configuration bases, holding exactly one file so far — deliberately.

## What lives here

- **`tsconfig.strict.json`** — the strictness contract for every TypeScript workspace:
  `strict` plus the four flags beyond it (`noUncheckedIndexedAccess`,
  `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch`).
  Both `apps/api` and `apps/admin` extend it. Before this file, the API had all four from
  its first commit and the admin had none of them — two compilers disagreeing about what
  "checked" means, and the admin's gate quietly weaker. Wiring the admin up surfaced two
  real `exactOptionalPropertyTypes` defects on its first run.

Module systems, JSX, decorators and path aliases stay app-specific on purpose: the API is
CommonJS with decorator metadata, the admin is a bundler-resolved Next app, and a shared
base that tried to own those would fight both.

## What deliberately does not live here

| Concern            | Where it is, and why it stays there                                     |
| ------------------ | ----------------------------------------------------------------------- |
| ESLint             | one flat config per app — the rule sets genuinely differ (Nest vs Next) |
| Prettier           | `.prettierrc.json` at the root — already shared, nothing to move        |
| Environment schema | `apps/api/src/config/env.ts` — it is API code, not configuration        |

The drift this package exists to prevent is real and has already happened once: the API
had a `lint` script and no ESLint configuration at all, which nothing noticed because no
CI job ran it. Environment validation stays where it is and keeps its property: it runs at
boot and **refuses to start on a missing or malformed variable** — failing at deploy time
beats failing at 3 a.m. on match day.
