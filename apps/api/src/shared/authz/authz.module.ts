import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';

import { IdentityModule } from '@/modules/identity/identity.module';
import { AuthzGuard } from './authz.guard';
import { PermissionResolverService } from './permission-resolver.service';

/**
 * Registers AuthzGuard globally.
 *
 * Global registration is the point: it makes the guard impossible to forget on a new
 * route. Opting out requires writing `@Public()`, which is visible in review.
 */
@Global()
@Module({
  imports: [IdentityModule],
  providers: [
    PermissionResolverService,
    { provide: APP_GUARD, useClass: AuthzGuard },
  ],
  exports: [PermissionResolverService],
})
export class AuthzModule {}
