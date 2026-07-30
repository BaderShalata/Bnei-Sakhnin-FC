import { Module } from '@nestjs/common';

import { MembershipModule } from '../membership/membership.module';

import { MediaModule } from '../media/media.module';
import { AdminShopController } from './admin-shop.controller';
import { AdminShopService } from './admin-shop.service';
import { CartService } from './cart.service';
import { CatalogueService } from './catalogue.service';
import { ShopCheckoutService } from './shop-checkout.service';
import { ShopController } from './shop.controller';

/**
 * Phase 5 — commerce.
 *
 * Deliberately **pickup only** for v1, which the plan's own risk table endorses: "no
 * fulfilment process exists (Audit Q23) — pickup-only is a valid, simpler v1". Shipping,
 * delivery pricing and VAT arithmetic are not here, because building them against a process
 * the club has not decided on produces something an accountant has to unpick.
 *
 * The payment path is Phase 4's, reused rather than reimplemented. Orders carry both ticket
 * and merchandise lines; the webhook that issues tickets is the same one that decrements
 * stock. A parallel commerce checkout would be a second place for a double charge to live.
 */
@Module({
  imports: [MembershipModule, MediaModule],
  controllers: [ShopController, AdminShopController],
  providers: [CatalogueService, CartService, ShopCheckoutService, AdminShopService],
  exports: [CatalogueService, CartService],
})
export class CommerceModule {}
