import js from '@eslint/js';
import tseslint from 'typescript-eslint';

/**
 * The API had a `lint` script and the typescript-eslint packages installed, but no config
 * file — so `npm run lint` had been exiting 2 with "couldn't find eslint.config.js" since
 * the workspace was created, and CI never ran it. The largest and most security-sensitive
 * codebase here was the one nothing was linting.
 *
 * The rules below are chosen to catch defects, not to argue about style. Formatting is
 * Prettier's job; a lint rule that only disagrees about whitespace trains people to stop
 * reading lint output.
 */
export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', 'prisma/migrations/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      // The one that matters most here. An un-awaited promise in a request handler is how
      // a write silently does not happen, and this codebase deliberately uses `void x` for
      // the handful of genuine fire-and-forget calls — so the rule flags anything that is
      // not explicitly marked as one.
      '@typescript-eslint/no-floating-promises': 'error',
      // Passing an async function where a void callback is expected swallows rejections.
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      // `||` treats 0 as absent, which on a scoreline or a minute is wrong. Strings are
      // exempt because this codebase coalesces empty strings on purpose — alt text that
      // is `''` is not alt text, and `'' ?? fallback` would keep the empty string, so
      // enforcing `??` there would introduce the bug rather than prevent it.
      '@typescript-eslint/prefer-nullish-coalescing': [
        'error',
        { ignorePrimitives: { string: true } },
      ],

      // `_`-prefixed arguments are a deliberate "unused, and that is the point" marker.
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    // Tests reach into internals and hand fixtures to typed parameters on purpose.
    files: ['**/*.spec.ts', 'scripts/**', 'prisma/**'],
    rules: {
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
    },
  },
);
