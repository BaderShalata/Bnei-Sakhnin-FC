/**
 * Writes the API's OpenAPI document to `packages/api-contracts/openapi.json`.
 *
 * The committed copy is the contract clients generate from; this script is how it is
 * produced, and CI diffs a fresh emission against the committed file so the two cannot
 * drift apart silently.
 *
 * This lives in `src/` and runs from `dist/` deliberately — not from `tsx`. Swagger reads
 * parameter and property types from `emitDecoratorMetadata` output, which the esbuild
 * pipeline behind `tsx` does not produce: run that way, the document emits with zero
 * schemas and looks plausible. Only the compiled app describes itself truthfully, so the
 * npm script builds first.
 *
 * The application is created but never listens and never inits — building the document
 * needs the routing metadata, not live connections. The environment must still validate,
 * which is correct: a spec emitted from an app that cannot boot is not a spec anyone
 * should commit.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { NestFactory } from '@nestjs/core';

import { AppModule } from '../app.module';
import { buildOpenApiDocument } from '../openapi';

async function main(): Promise<void> {
  const app = await NestFactory.create(AppModule, { logger: false });
  const document = buildOpenApiDocument(app);

  // npm workspace scripts run with cwd at the workspace root (apps/api).
  const out = resolve(process.cwd(), '../../packages/api-contracts/openapi.json');
  writeFileSync(out, `${JSON.stringify(document, null, 2)}\n`);

  const schemas = Object.keys(document.components?.schemas ?? {}).length;
  // eslint-disable-next-line no-console
  console.log(
    `Wrote ${Object.keys(document.paths).length} paths, ${schemas} schemas → ${out}`,
  );
  if (schemas === 0) {
    // The zero-schema document is exactly what a metadata-less pipeline produces, and it
    // would replace a good contract with an empty one while exiting 0.
    throw new Error('Document has no schemas — was this run without emitDecoratorMetadata?');
  }
  await app.close();
}

void main().then(
  () => process.exit(0),
  (err) => {
    // eslint-disable-next-line no-console
    console.error(err);
    process.exit(1);
  },
);
