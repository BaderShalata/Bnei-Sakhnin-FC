import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/**
 * Unit suite.
 *
 * Explicitly excludes `*.integration.spec.ts`. Vitest's default include pattern matches
 * them, so without this the unit run tries to load tests that need a database and fails —
 * which is exactly what happened, and was hidden locally by grepping the output for
 * "Tests " and reading the passing count while the "2 failed" line sat directly above it.
 *
 * This suite must stay fast and require nothing, so it runs everywhere and is never
 * skipped. The integration suite has its own config and its own CI step.
 */
export default defineConfig({
  resolve: {
    // vitest does not read tsconfig paths, and application code imports through `@/`.
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    exclude: ['**/node_modules/**', '**/dist/**', '**/*.integration.spec.ts'],
  },
});
