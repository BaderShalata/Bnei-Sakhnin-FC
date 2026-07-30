import { Module } from '@nestjs/common';

import { PollsController } from './polls.controller';
import { PollsService } from './polls.service';

/**
 * Phase 3 — engagement.
 *
 * Polls first, because Man of the Match is the one thing a supporter opens the app for on a
 * Sunday evening. Predictions, the loyalty ledger and leaderboards follow into this module.
 */
@Module({
  controllers: [PollsController],
  providers: [PollsService],
  exports: [PollsService],
})
export class EngagementModule {}
