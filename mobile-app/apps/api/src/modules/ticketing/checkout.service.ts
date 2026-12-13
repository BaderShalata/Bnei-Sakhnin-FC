import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomBytes } from 'node:crypto';

import { PrismaService } from '@/shared/database/prisma.service';
import { AuditService } from '@/shared/audit/audit.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';
import { InventoryService } from './inventory.service';
import { MockPaymentProvider, type WebhookPayload } from './payment-provider';
import { MembershipService } from '../membership/membership.service';

/**
 * Checkout and payment.
 *
 * Three rules from ARCHITECTURE §7.2, all of which are about not trusting the client:
 *
 * 1. **The total is computed server-side** from the held inventory. The request carries a
 *    hold id, not an amount. Price tampering is not hypothetical here — the legacy app had
 *    it (audit §9.8).
 * 2. **Checkout is idempotent.** A replayed request returns the original order rather than
 *    creating a second one, because a supporter double-tapping "pay" on a slow connection is
 *    the ordinary case.
 * 3. **The webhook sells the tickets, not the client.** A redirect back from the provider
 *    proves nothing; a signed webhook does.
 */
@Injectable()
export class CheckoutService {
  private readonly logger = new Logger(CheckoutService.name);
  private readonly provider = new MockPaymentProvider(
    process.env.PAYMENT_WEBHOOK_SECRET ?? 'mock-secret-for-local-development',
  );

  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
    private readonly audit: AuditService,
    private readonly memberships: MembershipService,
  ) {}

  /** Start a payment for an existing hold. */
  async checkout(holdId: string, userId: string, idempotencyKey: string, now = new Date()) {
    if (!idempotencyKey || idempotencyKey.length < 8) {
      throw AppError.validation('An Idempotency-Key header is required for checkout.');
    }

    const existing = await this.prisma.order.findUnique({
      where: { idempotencyKey },
      include: { payments: true },
    });
    if (existing) {
      // The replay path. Returning the original result is the whole point of the key: the
      // alternative is a second order, and eventually a second charge.
      if (existing.userId !== userId) {
        // Someone else's key. Refused rather than answered, since the reply would disclose
        // another supporter's order.
        throw AppError.forbidden();
      }
      return this.describe(existing.id);
    }

    const hold = await this.prisma.ticketHold.findUnique({
      where: { id: holdId },
      include: { ticketType: true },
    });
    if (!hold || hold.userId !== userId) throw AppError.notFound('Reservation');
    if (hold.releasedAt || hold.expiresAt <= now) {
      throw AppError.validation(
        'That reservation has expired. Please choose your tickets again.',
      );
    }
    if (hold.convertedAt)
      throw AppError.conflict('That reservation has already been paid for.');

    // Server-side, from the catalogue row. Nothing the caller sent contributes a number.
    const unitPriceMinor = hold.ticketType.priceMinor;
    const totalMinor = unitPriceMinor * hold.quantity;

    const orderId = uuidv7();
    const session = await this.provider.createSession(orderId, totalMinor);

    await this.prisma.$transaction(async (tx) => {
      await tx.order.create({
        data: {
          id: orderId,
          userId,
          holdId,
          status: 'pending',
          totalMinor,
          currency: hold.ticketType.currency,
          idempotencyKey,
          items: {
            create: [
              {
                id: uuidv7(),
                ticketTypeId: hold.ticketTypeId,
                quantity: hold.quantity,
                unitPriceMinor,
              },
            ],
          },
          payments: {
            create: [
              {
                id: uuidv7(),
                status: 'pending',
                amountMinor: totalMinor,
                currency: hold.ticketType.currency,
                provider: this.provider.name,
                providerReference: session.reference,
              },
            ],
          },
        },
      });

      await this.audit.record(
        {
          action: 'order.created',
          entityType: 'order',
          entityId: orderId,
          actorUserId: userId,
          afterState: { totalMinor, quantity: hold.quantity },
        },
        tx,
      );
    });

    // The same shape the replay path answers with. The contract's typecheck caught the
    // two paths returning different JSON: a supporter double-tapping "pay" got a second
    // response missing `currency` — the same fact from the same endpoint in two dialects.
    return this.describe(orderId);
  }

  /**
   * Handle a provider webhook.
   *
   * The signature is checked before the body is parsed, the event id is recorded for
   * idempotency, and only then is anything sold. A retry from the provider is normal and
   * must not issue a second set of tickets.
   */
  async handleWebhook(rawBody: string, signature: string, now = new Date()) {
    const payload = this.provider.verify(rawBody, signature);
    if (!payload) {
      // Deliberately terse. A forged webhook should learn nothing about why it failed.
      throw AppError.forbidden('Invalid webhook signature');
    }

    try {
      await this.prisma.webhookEvent.create({
        data: { id: uuidv7(), provider: this.provider.name, eventId: payload.eventId },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        // Already handled. Acknowledged rather than refused, or the provider retries for
        // ever against an endpoint that is working correctly.
        this.logger.debug({ eventId: payload.eventId }, 'Webhook replay ignored');
        return { status: 'already_processed' as const };
      }
      throw error;
    }

    return this.applyOutcome(payload, now);
  }

  private async applyOutcome(payload: WebhookPayload, now: Date) {
    const payment = await this.prisma.payment.findFirst({
      where: { providerReference: payload.reference },
      include: { order: { include: { items: true } } },
    });
    if (!payment) {
      this.logger.warn({ reference: payload.reference }, 'Webhook for an unknown payment');
      return { status: 'unknown_payment' as const };
    }

    if (payload.outcome === 'failed') {
      await this.prisma.$transaction(async (tx) => {
        await tx.payment.update({ where: { id: payment.id }, data: { status: 'failed' } });
        await tx.order.update({
          where: { id: payment.orderId },
          data: { status: 'cancelled' },
        });

        // Merchandise goes back on the shelf in the same transaction that cancels the order.
        // Doing it afterwards leaves a window where the stock is reserved against an order
        // nobody is paying for, and the shirt is unsellable until somebody notices.
        for (const item of payment.order.items) {
          if (!item.productVariantId) continue;
          await tx.productVariant.update({
            where: { id: item.productVariantId },
            data: { reserved: { decrement: item.quantity } },
          });
        }
      });
      // The hold goes back on sale immediately rather than waiting to lapse: a failed
      // payment is a decision, not a silence.
      if (payment.order.holdId) await this.inventory.release(payment.order.holdId, now);
      return { status: 'failed' as const };
    }

    // The amount is checked against what the order says, not trusted from the webhook. A
    // provider that reports a smaller capture than the order is a reconciliation problem,
    // and issuing tickets for it would make it a free one.
    if (payload.amountMinor !== payment.order.totalMinor) {
      this.logger.error(
        {
          orderId: payment.orderId,
          expected: payment.order.totalMinor,
          received: payload.amountMinor,
        },
        'Webhook amount does not match the order — not issuing tickets',
      );
      return { status: 'amount_mismatch' as const };
    }

    const tickets = await this.prisma.$transaction(async (tx) => {
      if (payment.order.holdId) {
        await this.inventory.convert(payment.order.holdId, tx, now);
      }

      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: 'captured',
          ...(payload.cardBrand ? { cardBrand: payload.cardBrand } : {}),
          ...(payload.cardLastFour ? { cardLastFour: payload.cardLastFour } : {}),
        },
      });
      await tx.order.update({ where: { id: payment.orderId }, data: { status: 'paid' } });

      const created: string[] = [];
      for (const item of payment.order.items) {
        // A line is either tickets or merchandise — `ck_order_items_subject` guarantees it is
        // exactly one — so the two paths are a branch here rather than two checkout services.
        if (item.productVariantId) {
          // Reserved becomes sold: both counters move in one statement, so there is no moment
          // where the shirt is neither reserved nor gone.
          const variant = await tx.productVariant.update({
            where: { id: item.productVariantId },
            data: {
              reserved: { decrement: item.quantity },
              onHand: { decrement: item.quantity },
            },
          });
          await tx.inventoryMovement.create({
            data: {
              id: uuidv7(),
              variantId: item.productVariantId,
              delta: -item.quantity,
              reason: 'sold',
              // Stored rather than derived, exactly as `balance_after` is for loyalty: a
              // drift between the ledger and the shelf is then visible at the row that
              // caused it.
              onHandAfter: variant.onHand,
              orderId: payment.orderId,
            },
          });
          continue;
        }

        if (item.membershipTierId) {
          // Granted by the webhook, never by checkout — a client's redirect proves nothing.
          // The same rule that issues tickets and moves stock.
          const granted = await this.memberships.grant(
            payment.order.userId,
            item.membershipTierId,
            payment.orderId,
            now,
            tx,
          );
          this.logger.log(
            { orderId: payment.orderId, cardNumber: granted.cardNumber },
            'Membership granted',
          );
          continue;
        }

        if (!item.ticketTypeId) continue;
        for (let i = 0; i < item.quantity; i += 1) {
          const id = uuidv7();
          await tx.ticket.create({
            data: {
              id,
              orderId: payment.orderId,
              ticketTypeId: item.ticketTypeId,
              userId: payment.order.userId,
              // The QR carries this, never the row id. A database identifier in a QR code
              // is an invitation to enumerate.
              tokenNonce: randomBytes(24).toString('base64url'),
            },
          });
          created.push(id);
        }
      }

      await this.audit.record(
        {
          action: 'order.paid',
          entityType: 'order',
          entityId: payment.orderId,
          actorUserId: payment.order.userId,
          afterState: { tickets: created.length, totalMinor: payment.order.totalMinor },
        },
        tx,
      );

      return created;
    });

    await this.prisma.webhookEvent.updateMany({
      where: { provider: this.provider.name, eventId: payload.eventId },
      data: { processedAt: now },
    });

    this.logger.log(
      { orderId: payment.orderId, tickets: tickets.length },
      'Order paid and tickets issued',
    );
    return { status: 'paid' as const, tickets: tickets.length };
  }

  async describe(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { payments: true, tickets: { select: { id: true, status: true } } },
    });
    if (!order) throw AppError.notFound('Order');
    return {
      orderId: order.id,
      status: order.status,
      totalMinor: order.totalMinor,
      currency: order.currency,
      tickets: order.tickets.length,
      redirectUrl: order.payments[0]
        ? `/mock-checkout/${order.payments[0].providerReference}?order=${order.id}`
        : null,
    };
  }

  /**
   * A supporter's tickets, each with a freshly minted QR token.
   *
   * Minted per request and short-lived rather than stored. A stored token is a permanent
   * credential sitting in a database and in every screenshot ever taken of it; a fresh one
   * means a picture posted online last week will not open a gate this week.
   *
   * Two hours, which comfortably covers the journey and the queue without covering the
   * following fixture.
   */
  async ticketsFor(
    userId: string,
    tokens: { issue: (n: string, m: string, e: Date) => string },
  ) {
    const tickets = await this.prisma.ticket.findMany({
      where: { userId, status: 'issued' },
      include: {
        ticketType: {
          select: {
            key: true,
            matchId: true,
            translations: true,
            match: {
              select: {
                kickoffAt: true,
                homeTeam: { select: { translations: true } },
                awayTeam: { select: { translations: true } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000);
    return tickets.map((ticket) => ({
      id: ticket.id,
      typeName: ticket.ticketType.translations[0]?.name ?? ticket.ticketType.key,
      matchId: ticket.ticketType.matchId,
      kickoffAt: ticket.ticketType.match.kickoffAt.toISOString(),
      token: tokens.issue(ticket.tokenNonce, ticket.ticketType.matchId, expiresAt),
      tokenExpiresAt: expiresAt.toISOString(),
    }));
  }

  /**
   * The fields a wallet pass is built from, for a ticket the caller owns.
   *
   * Ownership and status are decided here, before any question of pass availability: a
   * ticket that is not yours answers 404 and learns nothing, and a voided ticket is
   * refused outright — a refunded supporter must not be able to mint a pass that still
   * looks presentable at a gate.
   */
  async describeTicketForPass(
    ticketId: string,
    userId: string,
  ): Promise<{
    ticketId: string;
    matchLabel: string;
    kickoffAt: string;
    typeName: string;
    serial: string;
  }> {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id: ticketId },
      include: {
        ticketType: {
          select: {
            key: true,
            translations: true,
            match: {
              select: {
                kickoffAt: true,
                homeTeam: { select: { translations: true } },
                awayTeam: { select: { translations: true } },
              },
            },
          },
        },
      },
    });
    // Missing and not-yours are one answer, for the same reason ownsOrder gives one.
    if (!ticket || ticket.userId !== userId) throw AppError.notFound('Ticket');
    if (ticket.status !== 'issued') {
      throw AppError.validation('This ticket is no longer valid, so it cannot become a pass.');
    }

    const home = ticket.ticketType.match.homeTeam.translations[0]?.shortName ?? '';
    const away = ticket.ticketType.match.awayTeam.translations[0]?.shortName ?? '';
    return {
      ticketId: ticket.id,
      matchLabel: `${home} – ${away}`,
      kickoffAt: ticket.ticketType.match.kickoffAt.toISOString(),
      typeName: ticket.ticketType.translations[0]?.name ?? ticket.ticketType.key,
      // The nonce, not the id: the pass barcode should carry the same value the gate
      // already validates, and the id reveals nothing useful to a scanner.
      serial: ticket.tokenNonce,
    };
  }

  async ownsOrder(orderId: string, userId: string): Promise<boolean> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { userId: true },
    });
    return order?.userId === userId;
  }

  /** Exposed so tests and the local mock checkout page can sign a body. */
  signForTesting(rawBody: string): string {
    return this.provider.sign(rawBody);
  }
}
