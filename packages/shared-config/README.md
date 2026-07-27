# packages/shared-config

Shared ESLint, Prettier, and tsconfig bases, plus the environment-variable schema.

Environment validation runs at boot and **refuses to start on a missing or malformed
variable** — failing at deploy time beats failing at 3 a.m. on match day.
