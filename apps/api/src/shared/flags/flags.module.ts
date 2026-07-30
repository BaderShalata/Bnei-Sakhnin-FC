import { Global, Module } from '@nestjs/common';

import { FeatureFlagService } from './feature-flag.service';

/**
 * Global, because a flag is asked about from anywhere and importing a module to ask "is this
 * switched on" would make the flag itself a coupling decision.
 */
@Global()
@Module({
  providers: [FeatureFlagService],
  exports: [FeatureFlagService],
})
export class FlagsModule {}
