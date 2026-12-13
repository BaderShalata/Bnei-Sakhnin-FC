import { Module } from '@nestjs/common';

import { MembershipController } from './membership.controller';
import { MembershipService } from './membership.service';
import { MembershipCheckoutService } from './membership-checkout.service';
import { MembershipSweeper } from './membership-sweeper';

/**
 * Phase 7 — membership and season tickets.
 *
 * Fantasy is deliberately **not** here. The plan: "not started until match, player, and
 * statistics data has been stable for a full season segment." That has not happened, and
 * building a game on statistics that are still moving produces a league table supporters
 * cannot trust and a support queue nobody planned for.
 *
 * `MembershipService` is exported because three other modules ask it what a supporter is
 * entitled to — loyalty, the shop checkout, and ticket holds. That is the whole point: a
 * benefit only printed on a card is a subscription the club cannot honour.
 */
@Module({
  controllers: [MembershipController],
  providers: [MembershipService, MembershipCheckoutService, MembershipSweeper],
  exports: [MembershipService, MembershipCheckoutService],
})
export class MembershipModule {}
