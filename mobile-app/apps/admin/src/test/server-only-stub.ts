/**
 * Stands in for the `server-only` package under vitest.
 *
 * That package exists to make a build fail if server code is pulled into a client bundle.
 * It does that by exporting nothing under the default condition and throwing, which means
 * any module importing it cannot be loaded by a plain Node test runner — including
 * `api-client.ts` and `dal.ts`, the two the session logic lives in.
 *
 * Aliasing it away here does not weaken the guarantee: `next build` still resolves the real
 * package, so a genuine client-component import still fails there.
 */
export {};
