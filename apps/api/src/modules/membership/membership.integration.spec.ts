import { afterAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import { MembershipService } from './membership.service';
import { MembershipCheckoutService } from './membership-checkout.service';
import { LoyaltyService } from '../engagement/loyalty.service';
import { InventoryService } from '../ticketing/inventory.service';
import type { PrismaService } from '@/shared/database/prisma.service';
import type { AuditService } from '@/shared/audit/audit.service';

/**
 * Membership, against a real database.
 *
 * The point of Phase 7 is that the benefits are **enforced**, not printed on a card. So most
 * of this drives the three modules that consume them — the loyalty ledger, the shop checkout,
 * and the ticket hold — and checks that a member and a non-member genuinely get different
 * answers from each.
 */
const audit = { record: () => Promise.resolve() } as unknown as AuditService;
const db = prisma as unknown as PrismaService;

const memberships = () => new MembershipService(db, audit);
const purchases = () => new MembershipCheckoutService(db, memberships(), audit);
const loyalty = () => new LoyaltyService(db, memberships());
const inventory = () => new InventoryService(db, memberships());

const users: string[] = [];
const tiers: string[] = [];
const types: string[] = [];

afterAll(async () => {
  if (users.length) {
    // Memberships first — they hold the order down by a unique FK — then the orders those
    // memberships were bought with, because an order item references the tier and the tier
    // cannot go until it does.
    await prisma.membership.deleteMany({ where: { userId: { in: users } } });
    const orders = await prisma.order.findMany({
      where: { userId: { in: users } },
      select: { id: true },
    });
    const orderIds = orders.map((o) => o.id);
    await prisma.orderItem.deleteMany({ where: { orderId: { in: orderIds } } });
    await prisma.payment.deleteMany({ where: { orderId: { in: orderIds } } });
    await prisma.order.deleteMany({ where: { id: { in: orderIds } } });
    await prisma.ticketHold.deleteMany({ where: { userId: { in: users } } });
    await prisma.loyaltyAccount.deleteMany({ where: { userId: { in: users } } });
    // Loyalty transactions are append-only, so probe users are neutralised rather than
    // removed — the same rule the ledger has forced since Phase 3.
    await prisma.user.updateMany({
      where: { id: { in: users } },
      data: { status: 'suspended', passwordHash: '$argon2id$disabled-probe-account' },
    });
  }
  if (types.length) {
    await prisma.ticketHold.deleteMany({ where: { ticketTypeId: { in: types } } });
    await prisma.ticketType.deleteMany({ where: { id: { in: types } } });
  }
  if (tiers.length) await prisma.membershipTier.deleteMany({ where: { id: { in: tiers } } });
  await closeDatabase();
});

async function supporter(): Promise<string> {
  const id = randomUUID();
  await prisma.user.create({
    data: {
      id,
      email: `member-probe-${id}@sakhnin.test`,
      passwordHash: '$argon2id$x',
      emailVerifiedAt: new Date(),
    },
  });
  users.push(id);
  return id;
}

async function tier(over: Record<string, unknown> = {}): Promise<string> {
  const id = randomUUID();
  await prisma.membershipTier.create({
    data: {
      id,
      key: `probe-${id.slice(0, 8)}`,
      priceMinor: 20_000,
      durationDays: 365,
      loyaltyMultiplierBps: 150,
      shopDiscountPercent: 10,
      ticketPriorityHours: 24,
      allowsSeasonTicket: true,
      translations: { create: [{ id: randomUUID(), locale: 'ar', name: 'عضوية' }] },
      ...over,
    },
  });
  tiers.push(id);
  return id;
}

/** A membership granted directly, standing in for a paid order. */
async function member(userId: string, tierId: string, over: Record<string, unknown> = {}) {
  const id = randomUUID();
  await prisma.membership.create({
    data: {
      id,
      userId,
      tierId,
      cardNumber: `9999 ${id.slice(0, 4)} ${id.slice(4, 8)}`,
      startsAt: new Date(Date.now() - 86_400_000),
      endsAt: new Date(Date.now() + 365 * 86_400_000),
      ...over,
    },
  });
  return id;
}

describe('what a membership entitles somebody to', () => {
  it('gives a non-member every benefit at its neutral value', async () => {
    // Not null. Every caller then has one code path, and "no membership" cannot be the
    // branch somebody forgets to write.
    const benefits = await memberships().benefitsFor(await supporter());

    expect(benefits.loyaltyMultiplierBps).toBe(100);
    expect(benefits.shopDiscountPercent).toBe(0);
    expect(benefits.ticketPriorityHours).toBe(0);
  });

  it('reads the tier for a member', async () => {
    const user = await supporter();
    await member(user, await tier());

    const benefits = await memberships().benefitsFor(user);

    expect(benefits.loyaltyMultiplierBps).toBe(150);
    expect(benefits.shopDiscountPercent).toBe(10);
  });

  it('gives nothing once the membership has run out, whatever the status says', async () => {
    // The clock decides, not the column — the same ordering as scheduled articles and open
    // polls. A sweeper that has not run yet must not hand out a discount.
    const user = await supporter();
    await member(user, await tier(), {
      startsAt: new Date(Date.now() - 400 * 86_400_000),
      endsAt: new Date(Date.now() - 86_400_000),
    });

    const benefits = await memberships().benefitsFor(user);

    expect(benefits.loyaltyMultiplierBps).toBe(100);
  });
});

describe('the loyalty multiplier, at the ledger', () => {
  it('pays a member more for the same action', async () => {
    const plain = await supporter();
    const gold = await supporter();
    await member(gold, await tier({ loyaltyMultiplierBps: 150 }));

    const plainBalance = await loyalty().award(plain, {
      points: 20,
      reason: 'probe',
      idempotencyKey: `probe-${randomUUID()}`,
    });
    const goldBalance = await loyalty().award(gold, {
      points: 20,
      reason: 'probe',
      idempotencyKey: `probe-${randomUUID()}`,
    });

    expect(plainBalance).toBe(20);
    expect(goldBalance).toBe(30);
  });

  it('records what the balance actually moved by, not the base figure', async () => {
    // A ledger that stores the base and displays the multiple is a ledger that does not
    // reconcile — and `balance_after` is checked by a constraint.
    const user = await supporter();
    await member(user, await tier({ loyaltyMultiplierBps: 200 }));

    await loyalty().award(user, {
      points: 15,
      reason: 'probe',
      idempotencyKey: `probe-${randomUUID()}`,
    });

    const entry = await prisma.loyaltyTransaction.findFirst({
      where: { userId: user },
      orderBy: { createdAt: 'desc' },
    });
    expect(entry?.points).toBe(30);
    expect(entry?.balanceAfter).toBe(30);
  });

  it('does not multiply a deduction', async () => {
    // Spending 100 points must cost 100, not 150, or membership punishes the member for
    // using it.
    const user = await supporter();
    await member(user, await tier({ loyaltyMultiplierBps: 150 }));
    await loyalty().award(user, {
      points: 100,
      reason: 'probe',
      idempotencyKey: `probe-${randomUUID()}`,
    });

    const after = await loyalty().award(user, {
      points: -100,
      reason: 'probe-spend',
      idempotencyKey: `probe-${randomUUID()}`,
    });

    // 100 became 150 on the way in; spending 100 costs exactly 100.
    expect(after).toBe(50);
  });
});

describe('the priority window, at the hold', () => {
  async function fixtureOnSale(generalSaleAt: Date | null): Promise<string> {
    const match = await prisma.match.findFirst({ select: { id: true } });
    if (!match) throw new Error('Seed football data first');
    const id = randomUUID();
    await prisma.ticketType.create({
      data: {
        id,
        matchId: match.id,
        key: `probe-${id.slice(0, 8)}`,
        priceMinor: 5000,
        capacity: 50,
        ...(generalSaleAt ? { generalSaleAt } : {}),
        salesCloseAt: new Date(Date.now() + 30 * 86_400_000),
      },
    });
    types.push(id);
    return id;
  }

  it('holds a non-member until general sale', async () => {
    const user = await supporter();
    const type = await fixtureOnSale(new Date(Date.now() + 3600_000));

    await expect(inventory().hold(type, 1, user)).rejects.toThrow(/go on sale/i);
  });

  it('lets a member in during their window', async () => {
    const user = await supporter();
    await member(user, await tier({ ticketPriorityHours: 24 }));
    const type = await fixtureOnSale(new Date(Date.now() + 3600_000));

    await expect(inventory().hold(type, 1, user)).resolves.toBeTruthy();
  });

  it('still holds a member outside even their window', async () => {
    const user = await supporter();
    await member(user, await tier({ ticketPriorityHours: 2 }));
    const type = await fixtureOnSale(new Date(Date.now() + 10 * 3600_000));

    await expect(inventory().hold(type, 1, user)).rejects.toThrow(/go on sale/i);
  });

  it('sells to everybody when no window was configured', async () => {
    // A fixture nobody filled in must not stop selling by omission.
    const user = await supporter();
    const type = await fixtureOnSale(null);

    await expect(inventory().hold(type, 1, user)).resolves.toBeTruthy();
  });
});

describe('joining', () => {
  it('issues a card number that is not the row id', async () => {
    // A database identifier on something a supporter reads out is an invitation to guess the
    // next one.
    const user = await supporter();
    const tierId = await tier();
    const order = await prisma.order.create({
      data: {
        id: randomUUID(),
        userId: user,
        totalMinor: 20_000,
        status: 'paid',
        idempotencyKey: `probe-${randomUUID()}`,
      },
    });

    const granted = await memberships().grant(user, tierId, order.id);

    expect(granted.cardNumber).toMatch(/^\d{4} \d{4} \d{4}$/);
    expect(granted.cardNumber).not.toContain(granted.id);
  });

  it('extends an early renewal rather than restarting it', async () => {
    // Somebody who renews a fortnight early must not lose the fortnight.
    const user = await supporter();
    const tierId = await tier({ durationDays: 30 });
    const endsAt = new Date(Date.now() + 14 * 86_400_000);
    await member(user, tierId, { endsAt });
    const order = await prisma.order.create({
      data: {
        id: randomUUID(),
        userId: user,
        totalMinor: 20_000,
        status: 'paid',
        idempotencyKey: `probe-${randomUUID()}`,
      },
    });

    await memberships().grant(user, tierId, order.id);

    const row = await prisma.membership.findFirst({ where: { userId: user } });
    const expected = endsAt.getTime() + 30 * 86_400_000;
    expect(Math.abs((row?.endsAt.getTime() ?? 0) - expected)).toBeLessThan(2000);
  });

  it('restarts from today when the old one had already lapsed', async () => {
    const user = await supporter();
    const tierId = await tier({ durationDays: 30 });
    await member(user, tierId, {
      startsAt: new Date(Date.now() - 400 * 86_400_000),
      endsAt: new Date(Date.now() - 10 * 86_400_000),
    });
    const order = await prisma.order.create({
      data: {
        id: randomUUID(),
        userId: user,
        totalMinor: 20_000,
        status: 'paid',
        idempotencyKey: `probe-${randomUUID()}`,
      },
    });

    await memberships().grant(user, tierId, order.id);

    const row = await prisma.membership.findFirst({ where: { userId: user } });
    // Thirty days from now, not thirty days from an expiry ten days ago.
    expect(row!.endsAt.getTime()).toBeGreaterThan(Date.now() + 29 * 86_400_000);
  });

  it('refuses a second membership payment while one is in progress', async () => {
    // Two orders for the same thing means two charges. The unique index stops the grant;
    // stopping the charge is better than refunding it.
    const user = await supporter();
    const tierId = await tier();
    await purchases().checkout(user, tierId, `probe-${randomUUID()}`);

    await expect(purchases().checkout(user, tierId, `probe-${randomUUID()}`)).rejects.toThrow(
      /already have a membership payment/i,
    );
  });

  it('returns the same order when the key is replayed', async () => {
    const user = await supporter();
    const tierId = await tier();
    const key = `probe-${randomUUID()}`;

    const first = await purchases().checkout(user, tierId, key);
    const second = await purchases().checkout(user, tierId, key);

    expect(second.orderId).toBe(first.orderId);
  });
});

describe('the database keeps only one membership alive', () => {
  it('refuses a second active row', async () => {
    // uq_memberships_active. Two overlapping memberships mean cancelling the first leaves the
    // second, and the supporter is charged for something nobody can see.
    const user = await supporter();
    await member(user, await tier());

    await expect(member(user, await tier())).rejects.toThrow();
  });

  it('allows a new one once the old is cancelled', async () => {
    const user = await supporter();
    const first = await member(user, await tier());
    await prisma.membership.update({
      where: { id: first },
      data: { status: 'cancelled', cancelledAt: new Date() },
    });

    await expect(member(user, await tier())).resolves.toBeTruthy();
  });
});
