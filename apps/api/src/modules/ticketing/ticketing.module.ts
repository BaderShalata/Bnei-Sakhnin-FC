import { Module } from '@nestjs/common';

import { MembershipModule } from '../membership/membership.module';

import { TicketingController } from './ticketing.controller';
import { ScanController } from './scan.controller';
import { ScanService } from './scan.service';
import { TicketTokenService } from './ticket-token';
import { CheckoutService } from './checkout.service';
import { InventoryService } from './inventory.service';
import { UnconfiguredWalletPassProvider, WalletPassProvider } from './wallet-pass.provider';
import { AdminTicketingController } from './admin-ticketing.controller';
import { AdminTicketingService } from './admin-ticketing.service';
import { AdminScannerController } from './admin-scanner.controller';
import { ScannerDeviceService } from './scanner-device.service';
import { ScannerDeviceGuard } from './scanner-device.guard';
import { AdminRefundController } from './admin-refund.controller';
import { RefundService } from './refund.service';

/**
 * Phase 4 — ticketing.
 *
 * The three hard problems from ARCHITECTURE §7 all live here and are all built: seat
 * concurrency (a database CHECK plus row locking), payment integrity (server-side pricing,
 * idempotent checkout, signature-verified webhooks), and ticket authenticity (Ed25519 tokens
 * over an opaque nonce, verified at a gate that may have no network).
 */
@Module({
  imports: [MembershipModule],
  controllers: [
    TicketingController,
    ScanController,
    AdminTicketingController,
    AdminScannerController,
    AdminRefundController,
  ],
  providers: [
    { provide: WalletPassProvider, useClass: UnconfiguredWalletPassProvider },
    InventoryService,
    CheckoutService,
    ScanService,
    AdminTicketingService,
    ScannerDeviceService,
    ScannerDeviceGuard,
    RefundService,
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
