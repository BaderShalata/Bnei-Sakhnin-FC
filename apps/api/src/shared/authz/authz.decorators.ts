import { SetMetadata, createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Permission } from './permissions';

export const PUBLIC_KEY = 'authz:public';
export const PERMISSIONS_KEY = 'authz:permissions';

/**
 * Marks a route as reachable without authentication.
 *
 * Deliberately explicit. The global guard denies by default, so forgetting this decorator
 * makes a route inaccessible — a visible failure. The opposite default would make
 * forgetting a guard silently expose the route, which is the failure mode this design
 * exists to prevent.
 */
export const Public = (): MethodDecorator & ClassDecorator =>
  SetMetadata(PUBLIC_KEY, true);

/**
 * Declares the permissions a route requires. All listed permissions must be held.
 *
 * A route with neither `@Public()` nor `@RequirePermissions()` is authenticated-only —
 * valid for endpoints like "my profile" where ownership, not permission, is the control.
 */
export const RequirePermissions = (
  ...permissions: Permission[]
): MethodDecorator & ClassDecorator => SetMetadata(PERMISSIONS_KEY, permissions);

export interface AuthenticatedUser {
  id: string;
  sessionId: string;
  permissions: Set<Permission>;
}

/** Injects the authenticated user, or undefined on a public route. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser | undefined => {
    const request = ctx.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    return request.user;
  },
);
