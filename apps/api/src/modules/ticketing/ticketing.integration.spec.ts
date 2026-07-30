import { afterAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import { InventoryService } from './inventory.service';
import { CheckoutService } from './checkout.service';
import type { PrismaService } from '@/shared/database/prisma.service';
import type { MembershipService } from '@/modules/membership/membership.service';
import { NO_MEMBERSHIP } from '@/modules/membership/benefits';
import type { AuditService } from '@/shared/audit/audit.service';

/**
 * A stub membership service. These suites are about the behaviour under test, not about
 * membership — a real one would make every expectation depend on a tier configuration that
 * has nothing to do with what is being asserted.
 */
const noMembership = {
  benefitsFor: () => Promise.resolve(NO_MEMBERSHIP),
} as unknown as MembershipService;

/**
 * Ticketing, against a real database.
 *
 * This is the first phase where a defect costs real money, and ARCHITECTURE §7 says the
 * correctness lives in PostgreSQL rather than in the services. These tests are written to
 * check that claim rather than to check the services agree with themselves — the overselling
 * one in particular runs concurrently, because a sequential test passes against a
 * check-then-insert that a real match-day would break in the first minute.
 */
const audit = { record: () => Promise.resolve() } as unknown as AuditService;
const inventory = () => new InventoryService(prisma as unknown as PrismaService, noMembership);
const checkout = () =>
  new CheckoutService(prisma as unknown as PrismaService, inventory(), audit, noMembership);

const types: string[] = [];
const users: string[] = [];

afterAll(async () => {
  // In dependency order. order_items and tickets reference a ticket type without a cascade
  // on purpose — a sold ticket must not vanish because somebody deleted a price band.
  if (types.length) {
    const orders = await prisma.order.findMany({
      where: { items: { some: { ticketTypeId: { in: types } } } },
      select: { id: true },
    });
    const orderIds = orders.map((o) => o.id);
    await prisma.ticket.deleteMany({ where: { ticketTypeId: { in: types } } });
    await prisma.orderItem.deleteMany({ where: { ticketTypeId: { in: types } } });
    await prisma.payment.deleteMany({ where: { orderId: { in: orderIds } } });
    await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
    await prisma.ticketHold.deleteMany({ where: { ticketTypeId: { in: types } } });
    await prisma.ticketType.deleteMany({ where: { id: { in: types } } });
  }
  if (users.length) {
    await prisma.user.updateMany({
      where: { id: { in: users } },
      data: { status: 'suspended', passwordHash: '$argon2id$disabled-probe-account' },
    });
  }
  await closeDatabase();
});

async function buyer(): Promise<string> {
  const id = randomUUID();
  await prisma.user.create({
    data: { id, email: `ticket-${id}@sakhnin.test`, passwordHash: '$argon2id$disabled' },
  });
  users.push(id);
  return id;
}

async function ticketType(
  opts: {
    capacity?: number;
    priceMinor?: number;
    maxPerUser?: number;
    salesCloseAt?: Date;
  } = {},
): Promise<string> {
  const match = await prisma.match.findFirst({ select: { id: true } });
  if (!match) throw new Error('Seed football data first');

  const id = randomUUID();
  await prisma.ticketType.create({
    data: {
      id,
      matchId: match.id,
      key: `probe-${id.slice(0, 8)}`,
      priceMinor: opts.priceMinor ?? 4500,
      capacity: opts.capacity ?? 100,
      maxPerUser: opts.maxPerUser ?? 6,
      salesCloseAt: opts.salesCloseAt ?? new Date(Date.now() + 86_400_000),
      translations: { create: [{ id: randomUUID(), locale: 'ar', name: 'مدرج' }] },
    },
  });
  types.push(id);
  return id;
}

describe('the stadium cannot be oversold', () => {
  it('refuses more than the capacity', async () => {
    const type = await ticketType({ capacity: 2 });
    const inv = inventory();
    await inv.hold(type, 2, await buyer());

    await expect(inv.hold(type, 1, await buyer())).rejects.toThrow(/sold out/i);
  });

  it('holds exactly the capacity when everyone arrives at once', async () => {
    // The real test. Ten supporters, four tickets, all at the same instant. A
    // check-then-insert passes the sequential test above and fails this one.
    const type = await ticketType({ capacity: 4 });
    const inv = inventory();
    const buyers = await Promise.all(Array.from({ length: 10 }, () => buyer()));

    const outcomes = await Promise.allSettled(buyers.map((user) => inv.hold(type, 1, user)));

    const won = outcomes.filter((o) => o.status === 'fulfilled').length;
    expect(won).toBe(4);

    const row = await prisma.ticketType.findUnique({ where: { id: type } });
    expect(row?.held).toBe(4);
    expect(row!.held + row!.sold).toBeLessThanOrEqual(row!.capacity);
  });

  it('keeps the database invariant even if the service is bypassed', async () => {
    // The CHECK constraint is the actual guarantee. If a future service, a script or a
    // migration moved these counters wrongly, this is what refuses.
    const type = await ticketType({ capacity: 5 });

    await expect(
      prisma.ticketType.update({ where: { id: type }, data: { held: 6 } }),
    ).rejects.toThrow();
  });

  it('puts a lapsed hold back on sale without waiting for a sweeper', async () => {
    // "A stalled worker cannot block sales" — ARCHITECTURE §7.1. Read paths honour the
    // expiry themselves.
    const type = await ticketType({ capacity: 1 });
    const inv = inventory();
    const first = await inv.hold(type, 1, await buyer());

    await prisma.ticketHold.update({
      where: { id: first.holdId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    await expect(inv.hold(type, 1, await buyer())).resolves.toBeTruthy();
  });

  it('shows availability net of lapsed holds', async () => {
    const type = await ticketType({ capacity: 3 });
    const inv = inventory();
    const hold = await inv.hold(type, 3, await buyer());
    await prisma.ticketHold.update({
      where: { id: hold.holdId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const match = await prisma.ticketType.findUnique({
      where: { id: type },
      select: { matchId: true },
    });
    const rows = await inv.availability(match!.matchId, 'ar');

    expect(rows.find((r) => r.id === type)?.available).toBe(3);
  });

  it('holds a supporter to their per-person limit', async () => {
    const type = await ticketType({ capacity: 50, maxPerUser: 4 });
    const inv = inventory();
    const user = await buyer();
    await inv.hold(type, 3, user);

    await expect(inv.hold(type, 2, user)).rejects.toThrow(/up to 4/i);
  });

  it('refuses once sales have closed', async () => {
    const type = await ticketType({ salesCloseAt: new Date(Date.now() - 1000) });

    await expect(inventory().hold(type, 1, await buyer())).rejects.toThrow(/closed/i);
  });
});

describe('the price comes from the catalogue', () => {
  it('computes the total server-side', async () => {
    const type = await ticketType({ priceMinor: 4500 });
    const result = await inventory().hold(type, 3, await buyer());

    expect(result.totalMinor).toBe(13_500);
  });

  it('charges the catalogue price, whatever the client believes', async () => {
    // The legacy app had client-side price tampering (audit §9.8). There is no field on any
    // request in this flow that carries an amount — the order's total is derived from the
    // held type, and this asserts that end to end.
    const type = await ticketType({ priceMinor: 9900 });
    const user = await buyer();
    const hold = await inventory().hold(type, 2, user);

    const order = await checkout().checkout(hold.holdId, user, `key-${randomUUID()}`);

    expect(order.totalMinor).toBe(19_800);
  });
});

describe('checkout is idempotent', () => {
  it('returns the original order when the request is replayed', async () => {
    const type = await ticketType();
    const user = await buyer();
    const hold = await inventory().hold(type, 1, user);
    const key = `key-${randomUUID()}`;

    const first = await checkout().checkout(hold.holdId, user, key);
    const second = await checkout().checkout(hold.holdId, user, key);

    expect(second.orderId).toBe(first.orderId);
    expect(await prisma.order.count({ where: { idempotencyKey: key } })).toBe(1);
  });

  it('does not hand somebody else’s order to whoever guesses the key', async () => {
    const type = await ticketType();
    const owner = await buyer();
    const hold = await inventory().hold(type, 1, owner);
    const key = `key-${randomUUID()}`;
    await checkout().checkout(hold.holdId, owner, key);

    await expect(checkout().checkout(hold.holdId, await buyer(), key)).rejects.toThrow();
  });

  it('refuses a reservation that has already lapsed', async () => {
    const type = await ticketType();
    const user = await buyer();
    const hold = await inventory().hold(type, 1, user);
    await prisma.ticketHold.update({
      where: { id: hold.holdId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    await expect(
      checkout().checkout(hold.holdId, user, `key-${randomUUID()}`),
    ).rejects.toThrow(/expired/i);
  });
});

describe('the webhook sells the tickets, not the client', () => {
  async function paidOrder(quantity = 2, priceMinor = 5000) {
    const type = await ticketType({ priceMinor });
    const user = await buyer();
    const hold = await inventory().hold(type, quantity, user);
    const order = await checkout().checkout(hold.holdId, user, `key-${randomUUID()}`);
    const payment = await prisma.payment.findFirst({ where: { orderId: order.orderId } });
    return { order, payment: payment!, user, type };
  }

  function body(reference: string, amountMinor: number, eventId = randomUUID()) {
    return JSON.stringify({ eventId, reference, outcome: 'captured', amountMinor });
  }

  it('issues one ticket per seat bought, and marks them sold', async () => {
    const { payment, type } = await paidOrder(2, 5000);
    const svc = checkout();
    const raw = body(payment.providerReference!, 10_000);

    const result = await svc.handleWebhook(raw, svc.signForTesting(raw));

    expect(result).toMatchObject({ status: 'paid', tickets: 2 });
    const row = await prisma.ticketType.findUnique({ where: { id: type } });
    expect(row?.sold).toBe(2);
    expect(row?.held).toBe(0);
  });

  it('refuses an unsigned webhook', async () => {
    const { payment } = await paidOrder();
    const raw = body(payment.providerReference!, 10_000);

    await expect(checkout().handleWebhook(raw, 'not-a-signature')).rejects.toThrow();
  });

  it('refuses a tampered body under a valid-looking signature', async () => {
    const { payment } = await paidOrder();
    const svc = checkout();
    const raw = body(payment.providerReference!, 10_000);
    const signature = svc.signForTesting(raw);
    const tampered = body(payment.providerReference!, 1);

    await expect(svc.handleWebhook(tampered, signature)).rejects.toThrow();
  });

  it('does not issue a second set of tickets when the provider retries', async () => {
    const { payment } = await paidOrder(2, 5000);
    const svc = checkout();
    const eventId = randomUUID();
    const raw = body(payment.providerReference!, 10_000, eventId);
    const signature = svc.signForTesting(raw);

    await svc.handleWebhook(raw, signature);
    const second = await svc.handleWebhook(raw, signature);

    expect(second.status).toBe('already_processed');
    expect(await prisma.ticket.count({ where: { orderId: payment.orderId } })).toBe(2);
  });

  it('refuses to issue tickets when the captured amount is not the order total', async () => {
    // A provider reporting a smaller capture than the order is a reconciliation problem.
    // Issuing tickets for it would make it a free one.
    const { payment, type } = await paidOrder(2, 5000);
    const svc = checkout();
    const raw = body(payment.providerReference!, 1);

    const result = await svc.handleWebhook(raw, svc.signForTesting(raw));

    expect(result.status).toBe('amount_mismatch');
    const row = await prisma.ticketType.findUnique({ where: { id: type } });
    expect(row?.sold).toBe(0);
  });

  it('puts the hold back on sale when the payment fails', async () => {
    const { payment, type } = await paidOrder(2, 5000);
    const svc = checkout();
    const raw = JSON.stringify({
      eventId: randomUUID(),
      reference: payment.providerReference,
      outcome: 'failed',
      amountMinor: 10_000,
    });

    await svc.handleWebhook(raw, svc.signForTesting(raw));

    const row = await prisma.ticketType.findUnique({ where: { id: type } });
    expect(row?.held).toBe(0);
    expect(row?.sold).toBe(0);
  });

  it('will not sell a hold that lapsed before the payment landed', async () => {
    // The slow-payment case. Selling anyway is how a stand is oversold by a supporter who
    // paid ten minutes after their reservation went back on sale.
    const type = await ticketType({ capacity: 1, priceMinor: 5000 });
    const user = await buyer();
    const hold = await inventory().hold(type, 1, user);
    const order = await checkout().checkout(hold.holdId, user, `key-${randomUUID()}`);
    const payment = await prisma.payment.findFirst({ where: { orderId: order.orderId } });
    await inventory().release(hold.holdId);

    const svc = checkout();
    const raw = body(payment!.providerReference!, 5000);

    await expect(svc.handleWebhook(raw, svc.signForTesting(raw))).rejects.toThrow(/expired/i);
    const row = await prisma.ticketType.findUnique({ where: { id: type } });
    expect(row?.sold).toBe(0);
  });
});
