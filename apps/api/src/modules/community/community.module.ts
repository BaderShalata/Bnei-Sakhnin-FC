import { Module } from '@nestjs/common';

import { AdminPostsController } from './admin-posts.controller';
import { AdminPostsService } from './admin-posts.service';
import { CommunityController } from './community.controller';
import { AppealsService } from './appeals.service';
import { CommunityService } from './community.service';
import { ModerationController } from './moderation.controller';
import { ModerationService } from './moderation.service';

/**
 * Phase 6 — community.
 *
 * Behind `community.enabled`, off by default. The plan makes moderation capacity a launch
 * gate rather than a follow-up — "do not launch without named moderators and a rota. Flag
 * stays off until staffed" — so the queue, the suspensions and the word list exist before the
 * feed does, and the flag is what the club turns on when the rota is real.
 *
 * Chat is deliberately absent: the plan puts it "later and separately flagged — explicitly
 * not required for first production release".
 */
@Module({
  controllers: [CommunityController, ModerationController, AdminPostsController],
  providers: [AppealsService, CommunityService, ModerationService, AdminPostsService],
  exports: [CommunityService],
})
export class CommunityModule {}
