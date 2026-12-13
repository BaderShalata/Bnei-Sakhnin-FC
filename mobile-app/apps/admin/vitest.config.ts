import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // See src/test/server-only-stub.ts — without this, nothing that talks to the API can
      // be loaded by a Node test runner at all.
      'server-only': fileURLToPath(new URL('./src/test/server-only-stub.ts', import.meta.url)),
    },
  },
  test: {
    // Node, not jsdom: what is worth testing here runs on the server — the proxy that
    // keeps the session alive, and the token arithmetic behind it.
    environment: 'node',
    include: ['src/**/*.spec.ts'],
  },
});
