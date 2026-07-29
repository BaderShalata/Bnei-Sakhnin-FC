import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    // Node, not jsdom: what is worth testing here runs on the server — the proxy that
    // keeps the session alive, and the token arithmetic behind it.
    environment: 'node',
    include: ['src/**/*.spec.ts'],
  },
});
