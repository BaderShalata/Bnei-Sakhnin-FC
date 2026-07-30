import { describe, expect, it, vi } from 'vitest';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';

import { AuthzGuard } from './authz.guard';
import { PUBLIC_KEY } from './authz.decorators';
import type { TokenService } from '@/modules/identity/token.service';
import type { PermissionResolverService } from './permission-resolver.service';

/**
 * Who a public route thinks is calling.
 *
 * This exists because of a defect found by driving the shop rather than by reading. The
 * basket is public so a supporter can shop before signing in — and with `request.user` left
 * unset on public routes, a signed-in supporter looked exactly like a guest. Their shopping
 * went to a guest token instead of their account, and checkout, which is *not* public, then
 * found an empty basket. Nothing errored anywhere. The basket simply belonged to nobody.
 *
 * The rule in both directions: a public route identifies the caller when it can, and treats
 * every failure as "anonymous" rather than as a refusal.
 */
const context = (headers: Record<string, string> = {}): ExecutionContext => {
  const request: Record<string, unknown> = { headers };
  return {
    getHandler: () => () => undefined,
    getClass: () => class Anon {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
};

const publicReflector = () =>
  ({
    getAllAndOverride: (key: string) => (key === PUBLIC_KEY ? true : []),
  }) as unknown as Reflector;

const requestOf = (ctx: ExecutionContext) =>
  ctx.switchToHttp().getRequest<{ user?: { id: string } }>();

function guard(
  tokens: Partial<TokenService>,
  permissions: Partial<PermissionResolverService>,
) {
  return new AuthzGuard(
    publicReflector(),
    tokens as TokenService,
    permissions as PermissionResolverService,
  );
}

const workingTokens = {
  verifyAccessToken: vi.fn().mockResolvedValue({ sub: 'user-1', sid: 'session-1' }),
  isSessionActive: vi.fn().mockResolvedValue(true),
};
const workingPermissions = { resolve: vi.fn().mockResolvedValue(new Set()) };

describe('a public route', () => {
  it('attaches a signed-in supporter', async () => {
    const ctx = context({ authorization: 'Bearer good-token' });

    await expect(guard(workingTokens, workingPermissions).canActivate(ctx)).resolves.toBe(
      true,
    );

    expect(requestOf(ctx).user?.id).toBe('user-1');
  });

  it('lets an anonymous caller through with no user', async () => {
    const ctx = context();

    await expect(guard(workingTokens, workingPermissions).canActivate(ctx)).resolves.toBe(
      true,
    );

    expect(requestOf(ctx).user).toBeUndefined();
  });

  it('treats a bad token as anonymous rather than refusing the page', async () => {
    // The route is public. An expired token must mean "treat them as a guest", never
    // "you cannot read this article".
    const ctx = context({ authorization: 'Bearer expired' });
    const tokens = {
      verifyAccessToken: vi.fn().mockRejectedValue(new Error('expired')),
      isSessionActive: vi.fn(),
    };

    await expect(guard(tokens, workingPermissions).canActivate(ctx)).resolves.toBe(true);

    expect(requestOf(ctx).user).toBeUndefined();
  });

  it('treats a revoked session as anonymous', async () => {
    // A cryptographically valid token whose session was signed out everywhere. It must not
    // carry an identity into a public route.
    const ctx = context({ authorization: 'Bearer revoked' });
    const tokens = {
      verifyAccessToken: vi.fn().mockResolvedValue({ sub: 'user-1', sid: 'session-1' }),
      isSessionActive: vi.fn().mockResolvedValue(false),
    };

    await expect(guard(tokens, workingPermissions).canActivate(ctx)).resolves.toBe(true);

    expect(requestOf(ctx).user).toBeUndefined();
  });

  it('ignores a header that is not a bearer token', async () => {
    const ctx = context({ authorization: 'Basic abc123' });

    await expect(guard(workingTokens, workingPermissions).canActivate(ctx)).resolves.toBe(
      true,
    );

    expect(requestOf(ctx).user).toBeUndefined();
  });

  it('stays public when permission lookup itself fails', async () => {
    // Redis being down must not turn the news feed into a 500 for everybody.
    const ctx = context({ authorization: 'Bearer good-token' });
    const permissions = { resolve: vi.fn().mockRejectedValue(new Error('redis down')) };

    await expect(guard(workingTokens, permissions).canActivate(ctx)).resolves.toBe(true);

    expect(requestOf(ctx).user).toBeUndefined();
  });
});
