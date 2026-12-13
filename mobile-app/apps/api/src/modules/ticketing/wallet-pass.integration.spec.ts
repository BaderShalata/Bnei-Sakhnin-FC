import { afterAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import { UnconfiguredWalletPassProvider } from './wallet-pass.provider';
import { CheckoutService } from './checkout.service';
import type { PrismaService } from '@/shared/database/prisma.service';

/**
 * The wallet-pass seam, against a real database.
 *
 * There is no signer yet — the Apple certificate and Google issuer account are external
 * dependencies only the club can obtain — so what these tests pin down is the part that
 * must already be true: ownership decides before availability, a voided ticket cannot
 * become a pass, and the unconfigured provider refuses with SERVICE_UNAVAILABLE rather
 * than pretending. When a real signer lands behind the interface, these tests keep
 * holding; only new signing tests join them.
 */
const db = prisma as unknown as PrismaService;
// The pass path never touches payments; the service's other collaborators are not used.
const checkout = () =>
  new CheckoutService(db, undefined as never, undefined as never, undefined as never);

const users: string[] = [];
const cleanup: { matches: string[]; types: string[]; orders: string[]; tickets: string[] } = {
  matches: [],
  types: [],
  orders: [],
  tickets: [],
};

afterAll(async () => {
  await prisma.ticket.deleteMany({ where: { id: { in: cleanup.tickets } } });
  await prisma.orderItem.deleteMany({ where: { orderId: { in: cleanup.orders } } });
  await prisma.order.deleteMany({ where: { id: { in: cleanup.orders } } });
  await prisma.ticketTypeTranslation.deleteMany({
    where: { ticketTypeId: { in: cleanup.types } },
  });
  await prisma.ticketType.deleteMany({ where: { id: { in: cleanup.types } } });
  await prisma.user.updateMany({
    where: { id: { in: users } },
    data: { status: 'suspended', passwordHash: '$argon2id$disabled-probe-account' },
  });
  await closeDatabase();
});

async function supporter(): Promise<string> {
  const id = randomUUID();
  await prisma.user.create({
    data: {
      id,
      email: `pass-probe-${id}@sakhnin.test`,
      passwordHash: '$argon2id$x',
      emailVerifiedAt: new Date(),
    },
  });
  users.push(id);
  return id;
}

async function issuedTicket(userId: string): Promise<string> {
  const match = await prisma.match.findFirstOrThrow({ select: { id: true } });
  const typeId = randomUUID();
  await prisma.ticketType.create({
    data: {
      id: typeId,
      matchId: match.id,
      key: `probe-${typeId.slice(0, 8)}`,
      priceMinor: 4_500,
      capacity: 10,
      salesCloseAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      translations: { create: [{ id: randomUUID(), locale: 'ar', name: 'مدرج تجريبي' }] },
    },
  });
  cleanup.types.push(typeId);

  const orderId = randomUUID();
  await prisma.order.create({
    data: {
      id: orderId,
      userId,
      status: 'paid',
      totalMinor: 4_500,
      currency: 'ILS',
      idempotencyKey: `probe-${orderId}`,
    },
  });
  cleanup.orders.push(orderId);

  const ticketId = randomUUID();
  await prisma.ticket.create({
    data: {
      id: ticketId,
      orderId,
      ticketTypeId: typeId,
      userId,
      tokenNonce: randomUUID().replace(/-/g, ''),
    },
  });
  cleanup.tickets.push(ticketId);
  return ticketId;
}

describe('describing a ticket for a pass', () => {
  it('the owner gets the fields a pass is built from', async () => {
    const owner = await supporter();
    const ticketId = await issuedTicket(owner);

    const described = await checkout().describeTicketForPass(ticketId, owner);
    expect(described.serial).toHaveLength(32);
    expect(described.matchLabel).toContain('–');
  });

  it('somebody else’s ticket answers not-found, not unavailable', async () => {
    const [owner, stranger] = await Promise.all([supporter(), supporter()]);
    const ticketId = await issuedTicket(owner);

    await expect(checkout().describeTicketForPass(ticketId, stranger)).rejects.toThrow(
      /not found/i,
    );
  });

  it('a voided ticket cannot become a pass', async () => {
    const owner = await supporter();
    const ticketId = await issuedTicket(owner);
    await prisma.ticket.update({ where: { id: ticketId }, data: { status: 'void' } });

    await expect(checkout().describeTicketForPass(ticketId, owner)).rejects.toThrow(
      /no longer valid/i,
    );
  });
});

describe('the unconfigured provider', () => {
  it('refuses with unavailability, not silence and not success', async () => {
    const provider = new UnconfiguredWalletPassProvider();
    expect(provider.configured).toBe(false);
    await expect(provider.apple()).rejects.toThrow(/not available yet/i);
    await expect(provider.google()).rejects.toThrow(/not available yet/i);
  });
});
