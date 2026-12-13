import { Module } from '@nestjs/common';

import { MembershipModule } from '../membership/membership.module';

import { PollsController } from './polls.controller';
import { PollsService } from './polls.service';
import { AdminPollsController } from './admin-polls.controller';
import { AdminPollsService } from './admin-polls.service';
import { LoyaltyController } from './loyalty.controller';
import { PredictionsController } from './predictions.controller';
import { LoyaltyService } from './loyalty.service';
import { PredictionsService } from './predictions.service';

/**
 * Phase 3 — engagement.
 *
 * Polls first, because Man of the Match is the one thing a supporter opens the app for on a
 * Sunday evening. Predictions, the loyalty ledger and leaderboards follow into this module.
 */
@Module({
  imports: [MembershipModule],
  controllers: [
    PollsController,
    AdminPollsController,
    PredictionsController,
    LoyaltyController,
  ],
  providers: [PollsService, AdminPollsService, PredictionsService, LoyaltyService],
  exports: [PollsService, PredictionsService, LoyaltyService],
})
export class EngagementModule {}
