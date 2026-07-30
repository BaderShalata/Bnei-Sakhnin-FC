import { Global, Module } from '@nestjs/common';

import { AdminFlagsController } from './admin-flags.controller';
import { AdminFlagsService } from './admin-flags.service';
import { FeatureFlagService } from './feature-flag.service';

/**
 * Global, because a flag is asked about from anywhere and importing a module to ask "is this
 * switched on" would make the flag itself a coupling decision.
 *
 * The admin half lives here too rather than in its own module: the reader and the writer have
 * to share the cache, or pressing a switch would leave the administrator looking at the old
 * answer for five seconds and pressing it again.
 */
@Global()
@Module({
  controllers: [AdminFlagsController],
  providers: [FeatureFlagService, AdminFlagsService],
  exports: [FeatureFlagService],
})
export class FlagsModule {}
