import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '@/shared/database/prisma.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';
import { MembershipService } from '../membership/membership.service';
import { mayBuyYet } from '../membership/benefits';

/** How long a supporter has to pay before their claim goes back on sale. */
export const HOLD_TTL_MS = 10 * 60 * 1000;

/**
 * Ticket inventory.
 *
 * ARCHITECTURE §7.1 is explicit that "correctness lives in PostgreSQL, not in Redis and not
 * in application code", and this service is written to keep that true rather than to
 * re-implement it:
 *
 * - `held + sold <= capacity` is a CHECK constraint. Every path that moves a counter does
 *   so inside a transaction that also takes `FOR UPDATE` on the row, so two supporters
 *   claiming the last ticket serialise rather than both succeed. If application logic were
 *   ever wrong anyway, the constraint refuses the write.
 * - **An expired hold is released on every read path**, not only by a sweeper. A stalled
 *   worker must not be able to hold a stand out of sale.
 * - The counters are moved by the payment webhook, never by the client.
 */
@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly membership: MembershipService,
  ) {}

  /**
   * What is genuinely available, with expired holds discounted.
   *
   * Computed rather than read straight off the counter, because `held` includes holds that
   * have lapsed but not yet been swept. Showing those as unavailable is how a match looks
   * sold out while ten minutes of abandoned baskets sit on the inventory.
   */
  async availability(matchId: string, locale: string, now = new Date()) {
    const types = await this.prisma.ticketType.findMany({
      where: { matchId },
      include: { translations: true },
      orderBy: { priceMinor: 'asc' },
    });

    const lapsed = await this.prisma.ticketHold.groupBy({
      by: ['ticketTypeId'],
      where: {
        ticketTypeId: { in: types.map((t) => t.id) },
        releasedAt: null,
        convertedAt: null,
        expiresAt: { lte: now },
      },
      _sum: { quantity: true },
    });
    const lapsedBy = new Map(lapsed.map((l) => [l.ticketTypeId, l._sum.quantity ?? 0]));

    return types.map((type) => {
      const stale = lapsedBy.get(type.id) ?? 0;
      const available = Math.max(0, type.capacity - type.sold - (type.held - stale));
      return {
        id: type.id,
        key: type.key,
        name:
          type.translations.find((t) => t.locale === locale)?.name ??
          type.translations[0]?.name ??
          type.key,
        priceMinor: type.priceMinor,
        currency: type.currency,
        available,
        maxPerUser: type.maxPerUser,
        onSale: type.salesCloseAt > now && available > 0,
        salesCloseAt: type.salesCloseAt.toISOString(),
      };
    });
  }

  /**
   * Claim inventory for a few minutes.
   *
   * The whole method is one transaction on purpose. Releasing lapsed holds, re-reading the
   * counter, and taking the new hold have to be atomic — doing them in sequence means the
   * capacity freed in step one can be taken by somebody else before step three.
   */
  async hold(
    ticketTypeId: string,
    quantity: number,
    userId: string,
    now = new Date(),
  ): Promise<{ holdId: string; expiresAt: Date; totalMinor: number }> {
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw AppError.validation('Choose how many tickets you want.');
    }

    return this.prisma.$transaction(async (tx) => {
      // FOR UPDATE: two supporters after the last pair of tickets queue here rather than
      // both reading "2 available" and both proceeding.
      const [type] = await tx.$queryRaw<
        {
          id: string;
          capacity: number;
          held: number;
          sold: number;
          price_minor: number;
          max_per_user: number;
          sales_close_at: Date;
          general_sale_at: Date | null;
        }[]
      >`SELECT id, capacity, held, sold, price_minor, max_per_user, sales_close_at, general_sale_at
        FROM ticket_types WHERE id = ${ticketTypeId}::uuid FOR UPDATE`;

      if (!type) throw AppError.notFound('Ticket type');

      if (type.sales_close_at <= now) {
        throw AppError.validation('Sales have closed for this ticket.');
      }

      // The membership priority window, enforced where the claim is made rather than where
      // the button is drawn. A benefit checked only in the app is one anybody can have by
      // sending the request themselves — and a member who paid for early access would be
      // queueing alongside them.
      const benefits = await this.membership.benefitsFor(userId, now);
      const window = mayBuyYet(type.general_sale_at, benefits, now);
      if (!window.allowed) {
        // Says when, not just no. "Not yet" with no time is indistinguishable from "never",
        // and a member who paid for priority is exactly the person who will ask.
        throw AppError.validation(
          `These go on sale at ${window.opensAt.toISOString().slice(11, 16)} on ` +
            `${window.opensAt.toISOString().slice(0, 10)}.`,
        );
      }

      // Lapsed holds return to the pool here, inside the same transaction that is about to
      // read the counter. A sweeper alone would leave this capacity unsellable until it ran.
      const expired = await tx.ticketHold.findMany({
        where: {
          ticketTypeId,
          releasedAt: null,
          convertedAt: null,
          expiresAt: { lte: now },
        },
        select: { id: true, quantity: true },
      });
      let held = type.held;
      if (expired.length > 0) {
        const freed = expired.reduce((sum, h) => sum + h.quantity, 0);
        await tx.ticketHold.updateMany({
          where: { id: { in: expired.map((h) => h.id) } },
          data: { releasedAt: now },
        });
        held -= freed;
      }

      const mine = await tx.ticketHold.aggregate({
        where: {
          ticketTypeId,
          userId,
          releasedAt: null,
          convertedAt: null,
          expiresAt: { gt: now },
        },
        _sum: { quantity: true },
      });
      const alreadyMine = mine._sum.quantity ?? 0;
      if (alreadyMine + quantity > type.max_per_user) {
        throw AppError.validation(
          `You can hold up to ${type.max_per_user} of these at a time.`,
        );
      }

      const available = type.capacity - type.sold - held;
      if (quantity > available) {
        // A distinct code, because "sold out" is not a validation failure — the request was
        // perfectly well formed and the answer is about the world, not the input.
        throw new AppError(
          'INVENTORY_UNAVAILABLE',
          available === 0 ? 'These tickets have sold out.' : `Only ${available} left.`,
        );
      }

      const holdId = uuidv7();
      const expiresAt = new Date(now.getTime() + HOLD_TTL_MS);

      await tx.ticketHold.create({
        data: { id: holdId, ticketTypeId, userId, quantity, expiresAt },
      });
      await tx.ticketType.update({
        where: { id: ticketTypeId },
        data: { held: held + quantity },
      });

      return {
        holdId,
        expiresAt,
        // Priced here, from the row this transaction is holding. The client is never asked
        // what a ticket costs.
        totalMinor: type.price_minor * quantity,
      };
    });
  }

  /** Give the inventory back. Idempotent: releasing twice is not an error. */
  async release(holdId: string, now = new Date()): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const hold = await tx.ticketHold.findUnique({ where: { id: holdId } });
      if (!hold || hold.releasedAt || hold.convertedAt) return;

      await tx.ticketHold.update({
        where: { id: holdId },
        data: { releasedAt: now },
      });
      await tx.ticketType.update({
        where: { id: hold.ticketTypeId },
        data: { held: { decrement: hold.quantity } },
      });
    });
  }

  /**
   * Turn a hold into sold inventory. Called by the webhook, never by a client.
   *
   * Idempotent by way of `convertedAt`: a provider retrying a delivery must not sell the
   * same tickets twice.
   */
  async convert(
    holdId: string,
    tx: Prisma.TransactionClient,
    now = new Date(),
  ): Promise<number> {
    const hold = await tx.ticketHold.findUnique({ where: { id: holdId } });
    if (!hold) throw AppError.notFound('Hold');
    if (hold.convertedAt) return hold.quantity;
    if (hold.releasedAt) {
      // The hold lapsed before the payment landed. Refusing here rather than selling
      // anyway is what stops a slow payment overselling the stand.
      throw new AppError(
        'INVENTORY_UNAVAILABLE',
        'That reservation expired before the payment completed.',
      );
    }

    await tx.ticketHold.update({ where: { id: holdId }, data: { convertedAt: now } });
    await tx.ticketType.update({
      where: { id: hold.ticketTypeId },
      data: {
        held: { decrement: hold.quantity },
        sold: { increment: hold.quantity },
      },
    });
    return hold.quantity;
  }
}
