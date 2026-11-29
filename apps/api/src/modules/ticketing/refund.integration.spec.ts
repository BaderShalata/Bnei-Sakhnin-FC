import { afterAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import { RefundService } from './refund.service';
import { ScanService } from './scan.service';
import { TicketTokenService } from './ticket-token';
import type { PrismaService } from '@/shared/database/prisma.service';
import type { AuditService } from '@/shared/audit/audit.service';

/**
 * Refunds, and what a refund does to everything it touches.
 *
 * The acceptance criterion this exists for is one line of the plan — "a refunded ticket is
 * refused at the gate" — and nothing enforced it until now: a refunded supporter could walk
 * straight in. The rest of the suite is about the undos a refund has to perform and the ones
 * it must *not*.
 */
const audit = { record: () => Promise.resolve() } as unknown as AuditService;
const db = prisma as unknown as PrismaService;
const tokens = TicketTokenService.generate('refund-test');

const refunds = () => new RefundService(db, audit);
const scanner = () => new ScanService(db, audit, tokens);

const users: string[] = [];
const orders: string[] = [];
const types: string[] = [];
const products: string[] = [];

afterAll(async () => {
  if (users.length) {
    await prisma.ticketScan.deleteMany({ where: { operatorUserId: { in: users } } });
  }
  if (orders.length) {
    await prisma.ticket.deleteMany({ where: { orderId: { in: orders } } });
    await prisma.orderItem.deleteMany({ where: { orderId: { in: orders } } });
    await prisma.payment.deleteMany({ where: { orderId: { in: orders } } });

    // An order that moved stock cannot be deleted at all: the ledger is append-only, so its
    // movement rows cannot go, and the ledger's foreign key is RESTRICT, so the order cannot
    // go either. That is the design, not an obstacle to work around.
    //
    // The first version of this wrapped both deletes in `.catch(() => undefined)` and moved
    // on, which is why twenty-eight probe orders were still sitting in the refundable list
    // hours later. Swallowing a cleanup failure does not clean anything up; it only removes
    // the evidence that it did not.
    const movedStock = await prisma.inventoryMovement.findMany({
      where: { orderId: { in: orders } },
      select: { orderId: true },
    });
    const permanent = new Set(movedStock.map((m) => m.orderId));
    await prisma.order.deleteMany({
      where: { id: { in: orders.filter((id) => !permanent.has(id)) } },
    });
  }
  if (types.length) await prisma.ticketType.deleteMany({ where: { id: { in: types } } });
  if (products.length) {
    const variants = await prisma.productVariant.findMany({
      where: { productId: { in: products } },
      select: { id: true, _count: { select: { movements: true } } },
    });
    const disposable = variants.filter((v) => v._count.movements === 0).map((v) => v.id);
    const permanent = variants.filter((v) => v._count.movements > 0).map((v) => v.id);
    await prisma.productVariant.deleteMany({ where: { id: { in: disposable } } });
    await prisma.productVariant.updateMany({
      where: { id: { in: permanent } },
      data: { isActive: false, onHand: 0, reserved: 0 },
    });
    await prisma.product.updateMany({
      where: { id: { in: products } },
      data: { status: 'archived' },
    });
  }
  if (users.length) {
    await prisma.user.updateMany({
      where: { id: { in: users } },
      data: { status: 'suspended', passwordHash: '$argon2id$disabled-probe-account' },
    });
  }
  await closeDatabase();
});

async function supporter(): Promise<string> {
  const id = randomUUID();
  await prisma.user.create({
    data: { id, email: `refund-probe-${id}@sakhnin.test`, passwordHash: '$argon2id$x' },
  });
  users.push(id);
  return id;
}

/** A paid ticket order, the shape the webhook leaves behind. */
async function paidTicketOrder(quantity = 2) {
  const match = await prisma.match.findFirst({ select: { id: true } });
  if (!match) throw new Error('Seed football data first');
  const userId = await supporter();

  const typeId = randomUUID();
  await prisma.ticketType.create({
    data: {
      id: typeId,
      matchId: match.id,
      key: `refund-${typeId.slice(0, 8)}`,
      priceMinor: 5000,
      capacity: 20,
      sold: quantity,
      salesCloseAt: new Date(Date.now() + 86_400_000),
    },
  });
  types.push(typeId);

  const orderId = randomUUID();
  await prisma.order.create({
    data: {
      id: orderId,
      userId,
      status: 'paid',
      totalMinor: 5000 * quantity,
      idempotencyKey: `refund-${orderId}`,
      items: {
        create: [{ id: randomUUID(), ticketTypeId: typeId, quantity, unitPriceMinor: 5000 }],
      },
      payments: {
        create: [
          {
            id: randomUUID(),
            status: 'captured',
            amountMinor: 5000 * quantity,
            provider: 'mock',
            providerReference: `ref-${orderId}`,
          },
        ],
      },
    },
  });
  orders.push(orderId);

  const nonces: string[] = [];
  for (let i = 0; i < quantity; i += 1) {
    const nonce = randomUUID().replace(/-/g, '');
    await prisma.ticket.create({
      data: {
        id: randomUUID(),
        orderId,
        ticketTypeId: typeId,
        userId,
        tokenNonce: nonce,
      },
    });
    nonces.push(nonce);
  }

  return { orderId, userId, typeId, matchId: match.id, nonces };
}

const future = () => new Date(Date.now() + 3_600_000);

describe('a refunded ticket', () => {
  it('is refused at the gate', async () => {
    // The acceptance criterion. Nothing enforced it before: a refunded supporter could walk
    // straight in, and the club had already given the money back.
    const order = await paidTicketOrder(1);
    const token = tokens.issue(order.nonces[0]!, order.matchId, future());
    await refunds().refund(order.orderId, 'Match postponed', await supporter());

    const result = await scanner().scan(token, order.matchId, { id: order.userId });

    expect(result.result).toBe('refunded');
  });

  it('is refused *as refunded*, not as already used', async () => {
    // Two different problems with two different next actions. "Already used" starts an
    // argument with somebody who has never been through a turnstile; "refunded" sends them to
    // the ticket office, which is where the answer actually is.
    const order = await paidTicketOrder(1);
    const token = tokens.issue(order.nonces[0]!, order.matchId, future());
    await refunds().refund(order.orderId, 'Duplicate purchase', await supporter());

    const result = await scanner().scan(token, order.matchId, { id: order.userId });

    expect(result.result).not.toBe('already_used');
    expect(result.result).toBe('refunded');
  });

  it('is recorded as a refused scan, like every other refusal', async () => {
    const order = await paidTicketOrder(1);
    const token = tokens.issue(order.nonces[0]!, order.matchId, future());
    await refunds().refund(order.orderId, 'Changed their mind', await supporter());

    await scanner().scan(token, order.matchId, { id: order.userId, gate: 'North 3' });

    const scan = await prisma.ticketScan.findFirst({
      where: { matchId: order.matchId, result: 'refunded' },
      orderBy: { recordedAt: 'desc' },
    });
    expect(scan?.gate).toBe('North 3');
  });
});

describe('refunding an order', () => {
  it('voids the tickets rather than deleting them', async () => {
    // The ticket has to keep existing for the gate to recognise it and refuse it. Deleting it
    // would make a refunded ticket indistinguishable from a forgery, and a steward would tell
    // the supporter the wrong thing.
    const order = await paidTicketOrder(2);

    await refunds().refund(order.orderId, 'Match postponed', await supporter());

    const tickets = await prisma.ticket.findMany({ where: { orderId: order.orderId } });
    expect(tickets).toHaveLength(2);
    expect(tickets.every((t) => t.status === 'void')).toBe(true);
  });

  it('puts the capacity back on sale', async () => {
    const order = await paidTicketOrder(2);

    await refunds().refund(order.orderId, 'Match postponed', await supporter());

    const type = await prisma.ticketType.findUnique({ where: { id: order.typeId } });
    expect(type?.sold).toBe(0);
  });

  it('does not return the seat of somebody who already went in', async () => {
    // A used ticket is somebody who went to the match. Returning that seat would oversell the
    // next sale — the refund is a money decision, not a retroactive un-attending.
    const order = await paidTicketOrder(2);
    const token = tokens.issue(order.nonces[0]!, order.matchId, future());
    await scanner().scan(token, order.matchId, { id: order.userId });

    await refunds().refund(order.orderId, 'Goodwill', await supporter());

    const type = await prisma.ticketType.findUnique({ where: { id: order.typeId } });
    // One of the two came back; the used one did not.
    expect(type?.sold).toBe(1);
  });

  it('marks the payment refunded', async () => {
    const order = await paidTicketOrder(1);

    await refunds().refund(order.orderId, 'Match postponed', await supporter());

    const payment = await prisma.payment.findFirst({ where: { orderId: order.orderId } });
    expect(payment?.status).toBe('refunded');
  });

  it('refuses a second refund', async () => {
    // A double-click must not attempt a second refund at the provider.
    const order = await paidTicketOrder(1);
    const actor = await supporter();
    await refunds().refund(order.orderId, 'Match postponed', actor);

    await expect(refunds().refund(order.orderId, 'Again', actor)).rejects.toThrow(
      /already been refunded/i,
    );
  });

  it('refuses to refund something that was never paid', async () => {
    const order = await paidTicketOrder(1);
    await prisma.order.update({ where: { id: order.orderId }, data: { status: 'pending' } });

    await expect(
      refunds().refund(order.orderId, 'Mistake', await supporter()),
    ).rejects.toThrow(/only a paid order/i);
  });

  it('refuses a refund with no reason', async () => {
    // It is the line an accountant reads later.
    const order = await paidTicketOrder(1);

    await expect(refunds().refund(order.orderId, ' ', await supporter())).rejects.toThrow(
      /Say why/i,
    );
  });
});

describe('refunding merchandise', () => {
  it('returns the stock through the ledger, not by a silent counter bump', async () => {
    // A shirt reappearing with nothing explaining where it came from is the first row of a
    // reconciliation nobody can finish.
    const userId = await supporter();
    const productId = randomUUID();
    const variantId = randomUUID();
    await prisma.product.create({
      data: {
        id: productId,
        slug: `refund-shirt-${productId.slice(0, 8)}`,
        status: 'active',
        fromPriceMinor: 10_000,
        translations: { create: [{ id: randomUUID(), locale: 'ar', name: 'قميص' }] },
        variants: {
          create: [
            {
              id: variantId,
              sku: `REFUND-${variantId.slice(0, 8)}`,
              priceMinor: 10_000,
              onHand: 5,
            },
          ],
        },
      },
    });
    products.push(productId);

    const orderId = randomUUID();
    await prisma.order.create({
      data: {
        id: orderId,
        userId,
        status: 'paid',
        totalMinor: 20_000,
        idempotencyKey: `refund-shop-${orderId}`,
        items: {
          create: [
            {
              id: randomUUID(),
              productVariantId: variantId,
              quantity: 2,
              unitPriceMinor: 10_000,
            },
          ],
        },
        payments: {
          create: [
            {
              id: randomUUID(),
              status: 'captured',
              amountMinor: 20_000,
              provider: 'mock',
              providerReference: `ref-shop-${orderId}`,
            },
          ],
        },
      },
    });
    orders.push(orderId);

    const outcome = await refunds().refund(orderId, 'Wrong size', await supporter());

    expect(outcome.stockReturned).toBe(2);
    const variant = await prisma.productVariant.findUnique({ where: { id: variantId } });
    expect(variant?.onHand).toBe(7);

    const movement = await prisma.inventoryMovement.findFirst({
      where: { orderId, reason: 'returned' },
    });
    expect(movement?.delta).toBe(2);
    expect(movement?.onHandAfter).toBe(7);
    // The reason travels onto the ledger row, so the shelf count can be explained later.
    expect(movement?.note).toBe('Wrong size');
  });
});

describe('the manual gate override', () => {
  it('records who let somebody in, and why', async () => {
    const order = await paidTicketOrder(1);
    const steward = await supporter();

    const result = await scanner().manualOverride(
      order.matchId,
      'Scanner would not read a damaged phone screen',
      { id: steward, gate: 'South 1' },
    );

    expect(result.result).toBe('manual_override');
    const scan = await prisma.ticketScan.findFirst({
      where: { matchId: order.matchId, result: 'manual_override' },
      orderBy: { recordedAt: 'desc' },
    });
    expect(scan?.overrideReason).toContain('damaged phone screen');
    expect(scan?.operatorUserId).toBe(steward);
    expect(scan?.gate).toBe('South 1');
  });

  it('refuses an override with no reason', async () => {
    // An override nobody can review is the same as no gate. The database says so too.
    const order = await paidTicketOrder(1);

    await expect(
      scanner().manualOverride(order.matchId, 'x', { id: await supporter() }),
    ).rejects.toThrow(/Say why/i);
  });

  it('does not attach itself to anybody’s ticket', async () => {
    // An override is a statement that a person was admitted, not a claim about which ticket
    // they held. Attaching one would put a fabricated admission on a real ticket.
    const order = await paidTicketOrder(1);

    await scanner().manualOverride(order.matchId, 'Ticket office confirmed by phone', {
      id: await supporter(),
    });

    const scan = await prisma.ticketScan.findFirst({
      where: { matchId: order.matchId, result: 'manual_override' },
      orderBy: { recordedAt: 'desc' },
    });
    expect(scan?.ticketId).toBeNull();
  });

  it('is refused by the database if a reason ever goes missing', async () => {
    // ck_ticket_scans_override_reason. The service check is the message; this is the rule.
    const order = await paidTicketOrder(1);

    await expect(
      prisma.ticketScan.create({
        data: {
          id: randomUUID(),
          clientScanId: randomUUID(),
          matchId: order.matchId,
          operatorUserId: order.userId,
          result: 'manual_override',
          scannedAt: new Date(),
        },
      }),
    ).rejects.toThrow();
  });

  it('shows up in the gate summary so it can be counted', async () => {
    const order = await paidTicketOrder(1);
    await scanner().manualOverride(order.matchId, 'Supervisor authorised', {
      id: await supporter(),
      gate: 'North 3',
    });

    const summary = await scanner().matchScanSummary(order.matchId);

    expect(summary.byGate.some((g) => g.result === 'manual_override')).toBe(true);
  });
});
