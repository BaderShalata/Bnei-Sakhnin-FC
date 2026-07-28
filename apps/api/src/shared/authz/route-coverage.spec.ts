import 'reflect-metadata';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { ALL_PERMISSIONS } from './permissions';

/**
 * "A test asserts that no route is reachable without a declared permission — this closes
 * the 'someone forgot the guard' gap by construction." — docs/ARCHITECTURE.md §8.2
 *
 * This is that test.
 *
 * It reads controller source rather than booting the Nest container, so it runs in
 * milliseconds with no database and cannot be skipped when infrastructure is unavailable.
 * A test that only runs when Postgres happens to be up is a test that stops running.
 *
 * Every route handler must be one of:
 *   - `@Public()`                — deliberately unauthenticated, and visible in review
 *   - `@RequirePermissions(...)` — requires specific permissions
 *   - listed in AUTHENTICATED_ONLY below, with a reason
 *
 * The third category exists because some endpoints are governed by ownership rather than
 * permission: "my profile" needs no permission, but must not be public. Each one is
 * enumerated here so adding a route to that category is a conscious act.
 */

const CONTROLLER_DIR = join(__dirname, '..', '..');

/** Routes controlled by ownership, not permission. Adding one requires a reason. */
const AUTHENTICATED_ONLY: Record<string, string> = {
  'AuthController.logout': 'Acts on the caller’s own session',
  'AuthController.logoutAll': 'Acts on the caller’s own sessions',
  'AuthController.me': 'Returns the caller’s own identity',
};

const HTTP_METHOD = /@(Get|Post|Put|Patch|Delete|Head|Options)\s*\(/;

interface Handler {
  controller: string;
  method: string;
  decorators: string;
}

function findControllerFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry === 'node_modules' || entry === 'dist') continue;
      out.push(...findControllerFiles(full));
    } else if (entry.endsWith('.controller.ts')) {
      out.push(full);
    }
  }
  return out;
}

function parseHandlers(file: string): Handler[] {
  const source = readFileSync(file, 'utf8');
  const controllerMatch = /export class (\w+)/.exec(source);
  const controller = controllerMatch?.[1] ?? 'Unknown';

  // Class-level decorators apply to every handler in the file.
  const classDecoratorBlock = source.slice(0, controllerMatch?.index ?? 0);
  const classIsPublic = /@Public\s*\(/.test(classDecoratorBlock);

  const handlers: Handler[] = [];
  const lines = source.split('\n');
  let pending: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed.startsWith('@')) {
      pending.push(trimmed);
      continue;
    }

    if (pending.some((d) => HTTP_METHOD.test(d))) {
      const nameMatch = /^(?:async\s+)?(\w+)\s*\(/.exec(trimmed);
      if (nameMatch?.[1]) {
        handlers.push({
          controller,
          method: nameMatch[1],
          decorators: pending.join('\n') + (classIsPublic ? '\n@Public()' : ''),
        });
        pending = [];
        continue;
      }
    }

    if (trimmed !== '' && !trimmed.startsWith('*') && !trimmed.startsWith('/')) {
      pending = [];
    }
  }

  return handlers;
}

const handlers = findControllerFiles(CONTROLLER_DIR).flatMap(parseHandlers);

describe('route authorisation coverage', () => {
  it('finds route handlers to check (guards against a silently broken parser)', () => {
    // Without this, a parser bug would make every assertion below vacuously pass — the
    // exact failure mode that let a CI guard in this repo go green against a moved file.
    expect(handlers.length).toBeGreaterThan(5);
  });

  it('every route declares Public, RequirePermissions, or an approved exemption', () => {
    const undeclared = handlers.filter((h) => {
      const id = `${h.controller}.${h.method}`;
      if (id in AUTHENTICATED_ONLY) return false;
      if (/@Public\s*\(/.test(h.decorators)) return false;
      if (/@RequirePermissions\s*\(/.test(h.decorators)) return false;
      return true;
    });

    expect(
      undeclared.map((h) => `${h.controller}.${h.method}`),
      'Add @Public(), @RequirePermissions(...), or an entry in AUTHENTICATED_ONLY with a reason',
    ).toEqual([]);
  });

  it('no route is both Public and permission-protected', () => {
    const contradictory = handlers
      .filter(
        (h) =>
          /@Public\s*\(/.test(h.decorators) && /@RequirePermissions\s*\(/.test(h.decorators),
      )
      .map((h) => `${h.controller}.${h.method}`);

    expect(contradictory).toEqual([]);
  });

  it('every permission referenced by a route exists in the catalogue', () => {
    const known = new Set<string>(ALL_PERMISSIONS);
    const unknown: string[] = [];

    for (const handler of handlers) {
      const match = /@RequirePermissions\s*\(([^)]*)\)/.exec(handler.decorators);
      if (!match?.[1]) continue;
      for (const raw of match[1].split(',')) {
        const key = raw.trim().replace(/^PERMISSIONS\./, '');
        if (!key) continue;
        // Referenced via the PERMISSIONS constant, so resolve the symbol name.
        const value = (ALL_PERMISSIONS as readonly string[]).find(
          (p) => p.toUpperCase().replace(/[.]/g, '_') === key,
        );
        if (!value && !known.has(key.replace(/['"]/g, ''))) {
          unknown.push(`${handler.controller}.${handler.method}: ${key}`);
        }
      }
    }

    expect(unknown).toEqual([]);
  });

  it('exemptions in AUTHENTICATED_ONLY still correspond to real routes', () => {
    // Stops the exemption list rotting into a set of names that no longer exist, which
    // would quietly widen it.
    const actual = new Set(handlers.map((h) => `${h.controller}.${h.method}`));
    const stale = Object.keys(AUTHENTICATED_ONLY).filter((id) => !actual.has(id));
    expect(stale).toEqual([]);
  });
});
