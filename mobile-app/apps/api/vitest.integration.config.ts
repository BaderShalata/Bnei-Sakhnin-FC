import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/**
 * Integration tests, separate from the unit suite on purpose.
 *
 * `npm test` must stay fast and require nothing, so it can run anywhere and is never
 * skipped. These need a live database, so they run under their own command and their own
 * CI step — and they exist because the unit suite is structurally incapable of catching a
 * whole class of failure.
 *
 * The motivating case: a generated migration dropped the full-text search columns, search
 * returned 500 for every locale, and it went unnoticed for several commits. Forty unit
 * tests passed the entire time, because not one of them touches Postgres.
 */
export default defineConfig({
  resolve: {
    // The `@/` alias exists in tsconfig, which vitest does not read. Application code
    // imports through it, so without this the modules under test cannot even load.
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    include: ['src/**/*.integration.spec.ts'],
    // Serial: these share one database, and parallel workers would race on the same rows.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
