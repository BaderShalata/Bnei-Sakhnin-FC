/**
 * Fails if `src/schema.d.ts` is stale against `openapi.json`.
 *
 * Same rule as the design tokens: generated output is committed so its diffs are
 * reviewable, and CI proves it was actually regenerated — code that compiles against
 * stale types is code compiling against values nobody reviewed.
 *
 * (The other half of the drift check — that `openapi.json` itself matches the API code —
 * runs in the API's section of CI, because emitting the document requires building the
 * API. See scripts/ci-locally.sh.)
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const out = join(tmpdir(), `sakhnin-schema-check-${process.pid}.d.ts`);
execFileSync('npx', ['openapi-typescript', 'openapi.json', '-o', out], {
  stdio: ['ignore', 'ignore', 'inherit'],
});

const fresh = readFileSync(out, 'utf8');
const committed = readFileSync(new URL('./src/schema.d.ts', import.meta.url), 'utf8');

if (fresh !== committed) {
  console.error(
    'src/schema.d.ts is stale against openapi.json.\n' +
      'Run: npm run generate -w @sakhnin/api-contracts',
  );
  process.exit(1);
}
console.log('schema.d.ts matches openapi.json');
