import { Module } from '@nestjs/common';

import { TicketingController } from './ticketing.controller';
import { ScanController } from './scan.controller';
import { ScanService } from './scan.service';
import { TicketTokenService } from './ticket-token';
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
  controllers: [TicketingController, ScanController],
  providers: [
    InventoryService,
    CheckoutService,
    ScanService,
    {
      // Generated at boot in development so the flow works out of the box. Production
      // supplies TICKET_SIGNING_KEY from the secret manager — a key that changes on every
      // restart would invalidate every ticket already in a supporter's phone.
      provide: TicketTokenService,
      useFactory: () => {
        const pem = process.env.TICKET_SIGNING_KEY;
        const pub = process.env.TICKET_PUBLIC_KEY;
        const keyId = process.env.TICKET_KEY_ID ?? 'dev-1';
        return pem && pub
          ? new TicketTokenService(keyId, pem, pub)
          : TicketTokenService.generate(keyId);
      },
    },
  ],
  exports: [InventoryService, CheckoutService, ScanService, TicketTokenService],
})
export class TicketingModule {}
