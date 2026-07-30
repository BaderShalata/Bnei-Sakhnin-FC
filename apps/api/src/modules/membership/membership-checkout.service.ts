import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { AuditService } from '@/shared/audit/audit.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';
import { MockPaymentProvider } from '../ticketing/payment-provider';
import { MembershipService } from './membership.service';

/**
 * Buying a membership.
 *
 * A third kind of order line, on the same payment path as tickets and merchandise. Phase 5
 * established the rule and it holds here for the same reason: a second checkout is a second
 * place for a double charge to live. Server-side pricing, an idempotent key, and a signed
 * webhook that is the thing which actually grants the membership.
 */
@Injectable()
export class MembershipCheckoutService {
  private readonly logger = new Logger(MembershipCheckoutService.name);
  private readonly provider = new MockPaymentProvider(
    process.env.PAYMENT_WEBHOOK_SECRET ?? 'mock-secret-for-local-development',
  );

  constructor(
    private readonly prisma: PrismaService,
    private readonly memberships: MembershipService,
    private readonly audit: AuditService,
  ) {}

  // No injectable `now`: nothing here depends on the clock. The membership window is set when
  // the *webhook* grants it, which is the moment the club was actually paid — not the moment
  // somebody opened a payment page and possibly walked away from it.
  async checkout(userId: string, tierId: string, idempotencyKey: string) {
    if (!idempotencyKey || idempotencyKey.length < 8) {
      throw AppError.validation('An Idempotency-Key header is required for checkout.');
    }

    const replay = await this.prisma.order.findUnique({ where: { idempotencyKey } });
    if (replay) {
      if (replay.userId !== userId) throw AppError.forbidden();
      const payment = await this.prisma.payment.findFirst({
        where: { orderId: replay.id },
        select: { providerReference: true },
      });
      return {
        orderId: replay.id,
        totalMinor: replay.totalMinor,
        currency: replay.currency,
        redirectUrl: `/mock-checkout/${payment?.providerReference ?? ''}?order=${replay.id}`,
        status: replay.status,
      };
    }

    const tier = await this.prisma.membershipTier.findUnique({ where: { id: tierId } });
    if (!tier || !tier.isActive) throw AppError.notFound('Membership tier');

    // Renewal is allowed and extends; a *second concurrent* purchase is not, because two
    // orders for the same thing means two charges. The unique index on active memberships
    // stops the grant, but stopping the charge is better than refunding it.
    const pending = await this.prisma.order.findFirst({
      where: {
        userId,
        status: 'pending',
        items: { some: { membershipTierId: { not: null } } },
      },
      select: { id: true },
    });
    if (pending) {
      throw AppError.conflict('You already have a membership payment in progress.');
    }

    const orderId = uuidv7();
    const session = await this.provider.createSession(orderId, tier.priceMinor);

    await this.prisma.$transaction(async (tx) => {
      await tx.order.create({
        data: {
          id: orderId,
          userId,
          status: 'pending',
          totalMinor: tier.priceMinor,
          currency: tier.currency,
          idempotencyKey,
          items: {
            create: [
              {
                id: uuidv7(),
                membershipTierId: tier.id,
                quantity: 1,
                // Copied, not referenced. A later price change must not rewrite what somebody
                // was charged — the same rule as every other order line.
                unitPriceMinor: tier.priceMinor,
              },
            ],
          },
          payments: {
            create: [
              {
                id: uuidv7(),
                status: 'pending',
                amountMinor: tier.priceMinor,
                currency: tier.currency,
                provider: this.provider.name,
                providerReference: session.reference,
              },
            ],
          },
        },
      });

      await this.audit.record(
        {
          action: 'membership.checkout',
          entityType: 'order',
          entityId: orderId,
          actorUserId: userId,
          afterState: { tier: tier.key, priceMinor: tier.priceMinor },
        },
        tx,
      );
    });

    return {
      orderId,
      totalMinor: tier.priceMinor,
      currency: tier.currency,
      redirectUrl: session.redirectUrl,
      status: 'pending',
    };
  }

  /**
   * Season tickets.
   *
   * Built on the Phase 4 ticketing domain rather than beside it: on purchase, an ordinary
   * `Ticket` is issued for every remaining home fixture. The gate, the scanner, the offline
   * manifest and the duplicate detection then all work on it with no special case — a season
   * ticket that needed its own scanner path would be a second place for a turnstile to be
   * wrong, on the one day of the week nobody can debug it.
   */
  async claimSeasonTicket(
    userId: string,
    ticketTypeKey: string,
    now = new Date(),
  ): Promise<{ seasonTicketId: string; issued: number }> {
    const membership = await this.prisma.membership.findFirst({
      where: { userId, status: 'active', endsAt: { gt: now } },
      include: { tier: true },
    });
    if (!membership) throw AppError.forbidden('A membership is required for a season ticket.');
    if (!membership.tier.allowsSeasonTicket) {
      throw AppError.forbidden('That membership does not include a season ticket.');
    }

    const season = await this.prisma.season.findFirst({ where: { isCurrent: true } });
    if (!season) throw AppError.notFound('Season');

    const existing = await this.prisma.seasonTicket.findFirst({
      where: { userId, seasonId: season.id },
    });
    const seasonTicket =
      existing ??
      (await this.prisma.seasonTicket.create({
        data: {
          id: uuidv7(),
          userId,
          membershipId: membership.id,
          seasonId: season.id,
          ticketTypeKey,
        },
      }));

    const issued = await this.issueOutstandingFixtures(seasonTicket.id, now);
    return { seasonTicketId: seasonTicket.id, issued };
  }

  /**
   * Issue tickets for fixtures a season-ticket holder does not have one for yet.
   *
   * Safe to run repeatedly, and designed to be: fixtures get added to a season after it has
   * started, so this is called on purchase *and* whenever the holder opens their wallet. The
   * "already has one" check is per fixture rather than a stored high-water mark, because a
   * fixture inserted out of order would sit permanently below any watermark.
   *
   * Capacity is respected. A season ticket is a promise about a seat, but it is not a promise
   * the stadium can break its own physics for — if a stand is genuinely full the issue fails
   * loudly here rather than at the turnstile.
   */
  async issueOutstandingFixtures(seasonTicketId: string, now = new Date()): Promise<number> {
    const seasonTicket = await this.prisma.seasonTicket.findUnique({
      where: { id: seasonTicketId },
      include: { membership: { select: { orderId: true } } },
    });
    if (!seasonTicket) throw AppError.notFound('Season ticket');

    // Every ticket traces to the payment that bought it, and for a season ticket that is the
    // membership's own order. Without one there is nothing to attribute the seat to, which is
    // a reconciliation problem rather than a supporter-facing one — so it fails here, loudly,
    // rather than issuing tickets nobody can account for.
    const orderId = seasonTicket.membership.orderId;
    if (!orderId) {
      throw AppError.conflict('That membership has no payment on record.');
    }

    const fixtures = await this.prisma.match.findMany({
      where: {
        seasonId: seasonTicket.seasonId,
        kickoffAt: { gt: now },
        ticketTypes: { some: { key: seasonTicket.ticketTypeKey } },
      },
      include: { ticketTypes: { where: { key: seasonTicket.ticketTypeKey } } },
      orderBy: { kickoffAt: 'asc' },
    });

    let issued = 0;
    for (const fixture of fixtures) {
      const type = fixture.ticketTypes[0];
      if (!type) continue;

      const already = await this.prisma.ticket.findFirst({
        where: { userId: seasonTicket.userId, ticketTypeId: type.id },
        select: { id: true },
      });
      if (already) continue;

      try {
        await this.prisma.$transaction(async (tx) => {
          // The same counter every other sale moves, so a season ticket cannot quietly
          // oversell a stand. `ck_ticket_types_inventory` refuses if it would.
          await tx.ticketType.update({
            where: { id: type.id },
            data: { sold: { increment: 1 } },
          });
          await tx.ticket.create({
            data: {
              id: uuidv7(),
              orderId,
              ticketTypeId: type.id,
              userId: seasonTicket.userId,
              tokenNonce: uuidv7().replace(/-/g, ''),
            },
          });
        });
        issued += 1;
      } catch (error) {
        // One full fixture must not stop the rest being issued. Logged as an error because a
        // season-ticket holder without a ticket is somebody who will be turned away.
        this.logger.error(
          { fixture: fixture.id, seasonTicketId, error },
          'Could not issue a season-ticket fixture',
        );
      }
    }

    if (issued > 0) {
      await this.prisma.seasonTicket.update({
        where: { id: seasonTicketId },
        data: { issuedCount: { increment: issued } },
      });
    }

    return issued;
  }
}
