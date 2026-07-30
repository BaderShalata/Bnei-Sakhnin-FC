import { Module } from '@nestjs/common';

import { TicketingController } from './ticketing.controller';
import { CheckoutService } from './checkout.service';
import { InventoryService } from './inventory.service';

/**
 * Phase 4 — ticketing.
 *
 * The three hard problems from ARCHITECTURE §7 live here. Seat concurrency and payment
 * integrity are built; ticket authenticity has its storage (an opaque nonce per ticket,
 * never the row id) and needs the Ed25519 signing and the scanner to follow.
 */
@Module({
  controllers: [TicketingController],
  providers: [InventoryService, CheckoutService],
  exports: [InventoryService, CheckoutService],
})
export class TicketingModule {}
