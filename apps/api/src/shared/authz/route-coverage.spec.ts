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

  // Ownership is the control on all of these: the user id comes from the verified token,
  // never from the request, so there is no permission that would add anything. A `userId`
  // parameter on any of them would be the authorisation bypass to look for.
  'NotificationsController.get': 'Reads the caller’s own preferences',
  'NotificationsController.update': 'Updates the caller’s own preferences',
  'NotificationsController.devices': 'Lists the caller’s own devices',
  'NotificationsController.register': 'Registers a device to the caller',
  'NotificationsController.detach': 'Detaches the caller’s own device',

  // Voting is every supporter's to do, so there is no permission to hold — but it must not
  // be public, because one vote per person is meaningless without knowing which person.
  // The identity comes from the token; an option id in the body is all the caller supplies.
  'PollsController.vote': 'Casts the caller’s own vote; identity comes from the token',
  'PredictionsController.answer': 'Submits the caller’s own prediction',
  'LoyaltyController.me': 'Reads the caller’s own balance and history',

  // Ticketing. All three act on the caller's own basket or order, and the identity comes
  // from the token — a userId parameter on any of them would be the bypass to look for.
  'TicketingController.hold': 'Claims inventory for the caller',
  'TicketingController.startCheckout': 'Pays for the caller’s own reservation',
  'TicketingController.order': 'Reads the caller’s own order',
  'TicketingController.myTickets': 'Lists the caller’s own tickets',
  'TicketingController.walletPass': 'Issues a pass for the caller’s own ticket',

  // Membership. Tiers are public — the price of joining is the first thing somebody deciding
  // whether to join wants to see. The rest is the caller's own membership, and there is no
  // permission a supporter could hold that would add anything.
  'MembershipController.card': 'Reads the caller’s own membership card',
  'MembershipController.join': 'Buys or renews the caller’s own membership',
  'MembershipController.seasonTicket':
    'Claims the season ticket the caller’s membership includes',

  // The community. Reading is public; everything that acts is the caller's own doing, and
  // the identity comes from the token — a userId in any of these bodies would be the bypass
  // to look for. There is no permission a supporter could hold that would add anything:
  // posting is governed by the feature flag, by their verification status, by a suspension,
  // and by the rate limit, none of which are permissions.
  'CommunityController.create': 'Posts as the caller',
  'CommunityController.remove': 'Deletes the caller’s own post',
  'CommunityController.comment': 'Comments as the caller',
  'CommunityController.like': 'Likes as the caller; one like per person needs a person',
  'CommunityController.reportPost': 'Reports as the caller; one report per person per item',
  'CommunityController.reportComment': 'Reports as the caller',
  'CommunityController.block': 'Blocks on the caller’s own behalf',
  'CommunityController.myAppeals': 'Lists moderation decisions about the caller',
  'CommunityController.fileAppeal': 'Appeals a decision that targeted the caller',
  'CommunityController.unblock': 'Unblocks on the caller’s own behalf',

  // The shop. Browsing and the basket are public so a supporter can shop before signing in;
  // these three cannot be, because each one is about a specific person's money or basket.
  'ShopController.merge': 'Folds the caller’s guest basket into their own account',
  'ShopController.quote': 'Prices the caller’s own basket',
  'ShopController.startCheckout': 'Pays for the caller’s own basket',

  'FollowsController.list': 'Lists the players the caller follows',
  'FollowsController.status': 'Reports whether the caller follows a player',
  'FollowsController.follow': 'Adds a follow for the caller',
  'FollowsController.unfollow': 'Removes the caller’s own follow',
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
  // The class that carries @Controller, not the first exported class in the file:
  // response DTOs are exported classes too, and once they started living above their
  // controllers, "first exported class" silently renamed every controller after them —
  // which broke the exemption keys and reported DTO fields as unguarded routes.
  const controllerDecorator = /@Controller\s*\(/.exec(source);
  const afterDecorator = source.slice(controllerDecorator?.index ?? 0);
  const classMatch = /export class (\w+)/.exec(afterDecorator);
  const controller = classMatch?.[1] ?? 'Unknown';
  const controllerIndex = (controllerDecorator?.index ?? 0) + (classMatch?.index ?? 0);

  // Class-level decorators apply to every handler in the class. Scan back only to the
  // end of whatever precedes the controller, so a DTO above it cannot contribute.
  const precedingBrace = source.lastIndexOf('\n}', controllerIndex);
  const classDecoratorBlock = source.slice(
    precedingBrace === -1 ? 0 : precedingBrace,
    controllerIndex,
  );
  const classIsPublic = /@Public\s*\(/.test(classDecoratorBlock);

  const handlers: Handler[] = [];
  const lines = source.split('\n');
  let pending: string[] = [];
  // Depth of an open decorator argument list. A decorator like @ApiOperation({...})
  // spans several lines, and the lines inside it are neither decorators nor a handler
  // signature. An earlier version treated them as "something else" and discarded the
  // pending decorators — so every route carrying a multi-line @ApiOperation was silently
  // skipped by this entire test. The parser must understand continuation, not guess.
  let depth = 0;

  for (const line of lines) {
    const trimmed = line.trim();

    const open = (line.match(/[({[]/g) ?? []).length;
    const close = (line.match(/[)}\]]/g) ?? []).length;

    if (depth > 0) {
      pending.push(trimmed);
      depth += open - close;
      continue;
    }

    if (trimmed.startsWith('@')) {
      pending.push(trimmed);
      depth += open - close;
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

/** Counts HTTP-method decorators directly, as an independent check on the parser. */
function countRouteDecorators(file: string): number {
  return (
    readFileSync(file, 'utf8').match(/@(Get|Post|Put|Patch|Delete|Head|Options)\s*\(/g) ?? []
  ).length;
}

const controllerFiles = findControllerFiles(CONTROLLER_DIR);
const handlers = controllerFiles.flatMap(parseHandlers);
const declaredRouteCount = controllerFiles.reduce((n, f) => n + countRouteDecorators(f), 0);

describe('route authorisation coverage', () => {
  it('parses every route in the codebase', () => {
    // Counted two independent ways: by walking decorators into handlers, and by simply
    // counting @Get/@Post/... occurrences. If they disagree the parser is dropping routes,
    // and every assertion below is checking less than it appears to.
    //
    // This replaces a weaker "found more than five" check, which passed happily while the
    // parser was silently skipping every route that carried a multi-line @ApiOperation.
    expect(handlers.length).toBe(declaredRouteCount);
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
