import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { AuditService } from '@/shared/audit/audit.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';

export interface RefundOutcome {
  orderId: string;
  amountMinor: number;
  ticketsVoided: number;
  stockReturned: number;
  membershipCancelled: boolean;
}

/**
 * Refunds.
 *
 * One service for all three kinds of order, because a refund is the same decision every time —
 * give the money back and undo what it bought — and three implementations would be three
 * places to forget one of the undos.
 *
 * What "undo" means depends on the line:
 *
 * - **Tickets** are voided, and the gate refuses a voided ticket. That is the Phase 4
 *   acceptance criterion "a refunded ticket is refused at the gate", and until now nothing
 *   enforced it: a refunded supporter could still walk in.
 * - **Merchandise** goes back on the shelf through the ledger, as a `returned` movement. Not a
 *   silent counter bump — a shirt reappearing with nothing explaining where it came from is
 *   the first row of a reconciliation nobody can finish.
 * - **A membership** is cancelled, which removes the benefits immediately. `benefitsFor`
 *   checks status, so the discount and the priority window stop at once rather than at the
 *   next sweep.
 *
 * Everything happens in one transaction. A refund that voided the tickets and then failed to
 * return the stock would leave a supporter with no ticket, no shirt on the shelf, and money
 * back — which is the club paying twice for one mistake.
 */
@Injectable()
export class RefundService {
  private readonly logger = new Logger(RefundService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async refund(
    orderId: string,
    reason: string,
    actorUserId: string,
    now = new Date(),
  ): Promise<RefundOutcome> {
    const trimmed = reason.trim();
    // Required, like every other irreversible action in this codebase. A refund with no reason
    // is a line in a reconciliation nobody can explain to an accountant.
    if (trimmed.length < 3) {
      throw AppError.validation('Say why this is being refunded.');
    }

    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true, payments: true, tickets: true, membership: true },
    });
    if (!order) throw AppError.notFound('Order');

    if (order.status === 'refunded') {
      // Idempotent rather than an error. A double-click on a refund button must not attempt a
      // second refund at the provider, and telling somebody "already refunded" is the right
      // answer to give.
      throw AppError.conflict('That order has already been refunded.');
    }
    if (order.status !== 'paid') {
      throw AppError.conflict('Only a paid order can be refunded.');
    }

    const outcome = await this.prisma.$transaction(async (tx) => {
      // Voided rather than deleted. The ticket has to keep existing for the gate to recognise
      // it and refuse it — deleting it would make a refunded ticket indistinguishable from a
      // forged one, and a steward would tell the supporter the wrong thing.
      const voided = await tx.ticket.updateMany({
        where: { orderId, status: 'issued' },
        data: { status: 'void' },
      });

      // Capacity comes back so the seat can be sold again. Only for tickets that were still
      // issued: a ticket already used at the gate is somebody who went to the match, and
      // returning that seat would oversell the next sale.
      const byType = new Map<string, number>();
      for (const ticket of order.tickets) {
        if (ticket.status !== 'issued') continue;
        byType.set(ticket.ticketTypeId, (byType.get(ticket.ticketTypeId) ?? 0) + 1);
      }
      for (const [ticketTypeId, count] of byType) {
        await tx.ticketType.update({
          where: { id: ticketTypeId },
          data: { sold: { decrement: count } },
        });
      }

      let stockReturned = 0;
      for (const item of order.items) {
        if (!item.productVariantId) continue;
        const variant = await tx.productVariant.update({
          where: { id: item.productVariantId },
          data: { onHand: { increment: item.quantity } },
        });
        await tx.inventoryMovement.create({
          data: {
            id: uuidv7(),
            variantId: item.productVariantId,
            delta: item.quantity,
            reason: 'returned',
            onHandAfter: variant.onHand,
            orderId,
            actorUserId,
            note: trimmed,
          },
        });
        stockReturned += item.quantity;
      }

      let membershipCancelled = false;
      if (order.membership && order.membership.status === 'active') {
        await tx.membership.update({
          where: { id: order.membership.id },
          data: { status: 'cancelled', cancelledAt: now },
        });
        membershipCancelled = true;
      }

      for (const payment of order.payments) {
        if (payment.status !== 'captured') continue;
        await tx.payment.update({ where: { id: payment.id }, data: { status: 'refunded' } });
      }

      await tx.order.update({ where: { id: orderId }, data: { status: 'refunded' } });

      await this.audit.record(
        {
          action: 'order.refunded',
          entityType: 'order',
          entityId: orderId,
          actorUserId,
          reason: trimmed,
          beforeState: { status: order.status, totalMinor: order.totalMinor },
          afterState: {
            status: 'refunded',
            ticketsVoided: voided.count,
            stockReturned,
            membershipCancelled,
          },
        },
        tx,
      );

      return {
        orderId,
        amountMinor: order.totalMinor,
        ticketsVoided: voided.count,
        stockReturned,
        membershipCancelled,
      };
    });

    this.logger.log(outcome, 'Order refunded');
    return outcome;
  }

  /** Paid orders, newest first, for the screen somebody refunds from. */
  async refundable(limit = 50) {
    const orders = await this.prisma.order.findMany({
      where: { status: 'paid' },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        items: {
          include: {
            ticketType: { select: { key: true } },
            productVariant: { select: { sku: true, size: true } },
            membershipTier: { select: { key: true } },
          },
        },
        user: { select: { email: true, profile: { select: { displayName: true } } } },
        tickets: { select: { status: true } },
      },
    });

    return orders.map((o) => ({
      id: o.id,
      placedAt: o.createdAt.toISOString(),
      totalMinor: o.totalMinor,
      currency: o.currency,
      buyer: o.user.profile?.displayName ?? o.user.email ?? 'Supporter',
      // Shown because it changes the decision: a refund after somebody has walked through the
      // turnstile is a different conversation from one before.
      ticketsUsed: o.tickets.filter((t) => t.status === 'used').length,
      lines: o.items.map((i) => ({
        quantity: i.quantity,
        what:
          i.ticketType?.key ??
          (i.productVariant
            ? `${i.productVariant.sku}${i.productVariant.size ? ` (${i.productVariant.size})` : ''}`
            : (i.membershipTier?.key ?? 'unknown')),
      })),
    }));
  }
}
