import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

import { TokenService } from '@/modules/identity/token.service';
import { AppError } from '@/shared/errors/error-codes';
import { PermissionResolverService } from './permission-resolver.service';
import { PERMISSIONS_KEY, PUBLIC_KEY, type AuthenticatedUser } from './authz.decorators';
import type { Permission } from './permissions';

/**
 * The single enforcement point for authentication and authorisation.
 *
 * Registered globally with APP_GUARD, so it runs on every route. **Deny by default**: a
 * route with no `@Public()` marker requires a valid access token, and a route that
 * declares permissions requires all of them.
 *
 * This is the correction to the defect the Phase 0 audit found in the legacy app, where
 * admin capability was decided client-side and the server accepted whatever it was told.
 * Hiding a button is not a security measure; this is.
 */
@Injectable()
export class AuthzGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenService,
    private readonly permissions: PermissionResolverService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];

    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, targets);
    const required =
      this.reflector.getAllAndOverride<Permission[]>(PERMISSIONS_KEY, targets) ?? [];

    // A public route that also declares permissions is a contradiction, and silently
    // honouring one of them would be worse than refusing to start.
    if (isPublic && required.length > 0) {
      throw new Error(
        `Route ${context.getClass().name}.${context.getHandler().name} is marked @Public() ` +
          `but also declares @RequirePermissions(). Remove one.`,
      );
    }

    const request = context.switchToHttp().getRequest<Request>();

    if (isPublic) {
      // A public route still identifies the caller when they happen to be signed in.
      //
      // Not doing so was a real defect, found by driving the shop: the basket is public so a
      // supporter can shop before signing in, and with `request.user` left unset a signed-in
      // supporter looked exactly like a guest. Their shopping went to a guest token instead
      // of their account, and checkout — which is not public — then found an empty basket.
      // Nothing errored anywhere; the basket simply belonged to nobody.
      //
      // Failures here are swallowed on purpose. The route is public: an expired token must
      // mean "treat them as a guest", never "refuse the page".
      await this.identifyIfPossible(request);
      return true;
    }

    const token = this.extractBearerToken(request);
    if (!token) throw AppError.unauthenticated();

    const claims = await this.tokens.verifyAccessToken(token);

    // The token can be cryptographically valid while its session has been revoked — by a
    // password change, a sign-out-everywhere, or reuse detection. Check.
    if (!(await this.tokens.isSessionActive(claims.sid))) {
      throw AppError.unauthenticated('Session has been revoked');
    }

    const held = await this.permissions.resolve(claims.sub);

    const user: AuthenticatedUser = {
      id: claims.sub,
      sessionId: claims.sid,
      permissions: held,
    };
    (request as Request & { user: AuthenticatedUser }).user = user;

    const missing = required.filter((p) => !held.has(p));
    if (missing.length > 0) {
      // The message names no permission: telling a caller exactly which permission they
      // lack maps the authorisation model for them.
      throw AppError.forbidden();
    }

    return true;
  }

  /**
   * Attach the caller to a public request, if they are signed in and their session is live.
   *
   * Every failure path here is a silent fall-through to "anonymous", which is the correct
   * answer for a public route: no token, a malformed one, an expired one, a revoked session.
   * None of those should stop somebody reading an article or browsing the shop.
   */
  private async identifyIfPossible(request: Request): Promise<void> {
    const token = this.extractBearerToken(request);
    if (!token) return;

    try {
      const claims = await this.tokens.verifyAccessToken(token);
      if (!(await this.tokens.isSessionActive(claims.sid))) return;

      (request as Request & { user: AuthenticatedUser }).user = {
        id: claims.sub,
        sessionId: claims.sid,
        permissions: await this.permissions.resolve(claims.sub),
      };
    } catch {
      // Anonymous. Deliberately indistinguishable from having sent no token at all.
    }
  }

  private extractBearerToken(request: Request): string | null {
    const header = request.headers.authorization;
    if (!header) return null;
    const [scheme, value] = header.split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !value) return null;
    return value;
  }
}
