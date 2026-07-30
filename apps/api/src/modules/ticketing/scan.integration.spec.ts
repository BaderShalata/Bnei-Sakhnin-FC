import { afterAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import { ScanService } from './scan.service';
import { TicketTokenService } from './ticket-token';
import type { PrismaService } from '@/shared/database/prisma.service';
import type { AuditService } from '@/shared/audit/audit.service';

/**
 * Stadium entry, against a real database.
 *
 * The case this exists for is two gates presented with the same screenshot at the same
 * moment. A read followed by a write lets both of them in, so the check and the mark are one
 * statement — and the concurrent test below is the only one that can tell the difference.
 */
const audit = { record: () => Promise.resolve() } as unknown as AuditService;
const tokens = TicketTokenService.generate('test-1');
const service = () => new ScanService(prisma as unknown as PrismaService, audit, tokens);

const created: string[] = [];
const users: string[] = [];
const types: string[] = [];

afterAll(async () => {
  if (created.length) await prisma.ticket.deleteMany({ where: { id: { in: created } } });
  if (types.length) {
    await prisma.orderItem.deleteMany({ where: { ticketTypeId: { in: types } } });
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

async function issuedTicket(): Promise<{
  nonce: string;
  matchId: string;
  operatorId: string;
}> {
  const match = await prisma.match.findFirst({ select: { id: true } });
  if (!match) throw new Error('Seed football data first');

  const userId = randomUUID();
  await prisma.user.create({
    data: { id: userId, email: `scan-${userId}@sakhnin.test`, passwordHash: '$argon2id$x' },
  });
  users.push(userId);

  const typeId = randomUUID();
  await prisma.ticketType.create({
    data: {
      id: typeId,
      matchId: match.id,
      key: `scan-${typeId.slice(0, 8)}`,
      priceMinor: 5000,
      capacity: 10,
      salesCloseAt: new Date(Date.now() + 86_400_000),
    },
  });
  types.push(typeId);

  const orderId = randomUUID();
  await prisma.order.create({
    data: {
      id: orderId,
      userId,
      totalMinor: 5000,
      idempotencyKey: `scan-${orderId}`,
    },
  });

  const ticketId = randomUUID();
  const nonce = randomUUID().replace(/-/g, '');
  await prisma.ticket.create({
    data: { id: ticketId, orderId, ticketTypeId: typeId, userId, tokenNonce: nonce },
  });
  created.push(ticketId);

  return { nonce, matchId: match.id, operatorId: userId };
}

const future = () => new Date(Date.now() + 3_600_000);

describe('admitting a ticket', () => {
  it('admits a valid one', async () => {
    const t = await issuedTicket();
    const token = tokens.issue(t.nonce, t.matchId, future());

    const result = await service().scan(token, t.matchId, {
      id: t.operatorId,
      gate: 'North 3',
    });

    expect(result.result).toBe('admitted');
  });

  it('refuses the same ticket a second time, and says when it was used', async () => {
    // "Already used" with no detail leaves a steward arguing with a supporter who may be
    // telling the truth.
    const t = await issuedTicket();
    const token = tokens.issue(t.nonce, t.matchId, future());
    await service().scan(token, t.matchId, { id: t.operatorId, gate: 'North 3' });

    const second = await service().scan(token, t.matchId, {
      id: t.operatorId,
      gate: 'South 1',
    });

    expect(second.result).toBe('already_used');
    if (second.result === 'already_used') {
      expect(second.gate).toBe('North 3');
      expect(Date.parse(second.usedAt)).toBeGreaterThan(0);
    }
  });

  it('admits exactly once when two gates scan the same screenshot at once', async () => {
    // The whole reason the check and the mark are one statement. A read-then-write passes
    // the sequential test above and lets both gates in here.
    const t = await issuedTicket();
    const token = tokens.issue(t.nonce, t.matchId, future());

    const outcomes = await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        service().scan(token, t.matchId, { id: t.operatorId, gate: `Gate ${i}` }),
      ),
    );

    expect(outcomes.filter((o) => o.result === 'admitted')).toHaveLength(1);
    expect(outcomes.filter((o) => o.result === 'already_used')).toHaveLength(5);
  });

  it('refuses a token forged with another key', async () => {
    const t = await issuedTicket();
    const forger = TicketTokenService.generate('forged');

    const result = await service().scan(
      forger.issue(t.nonce, t.matchId, future()),
      t.matchId,
      { id: t.operatorId },
    );

    expect(result.result).toBe('invalid');
  });

  it('refuses a valid ticket at the wrong fixture', async () => {
    // Usually a supporter at the wrong gate on the wrong night rather than a forgery, and
    // telling them which it is is the useful thing to do.
    const t = await issuedTicket();
    const token = tokens.issue(t.nonce, t.matchId, future());
    const other = randomUUID();

    const result = await service().scan(token, other, { id: t.operatorId });

    expect(result.result).toBe('wrong_match');
  });

  it('leaves the ticket usable when the scan was refused', async () => {
    // A wrong-gate scan must not burn the ticket. The supporter walks to the right gate.
    const t = await issuedTicket();
    const token = tokens.issue(t.nonce, t.matchId, future());
    await service().scan(token, randomUUID(), { id: t.operatorId });

    const result = await service().scan(token, t.matchId, { id: t.operatorId });

    expect(result.result).toBe('admitted');
  });
});

describe('the offline manifest', () => {
  it('carries hashes and the public key, and no holder', async () => {
    // A scanner lost at a stadium should reveal which tickets exist, never who holds them.
    const t = await issuedTicket();

    const manifest = await service().manifest(t.matchId);

    expect(manifest.nonces).toContain(t.nonce);
    expect(manifest.publicKey).toContain('PUBLIC KEY');
    expect(JSON.stringify(manifest)).not.toContain('@sakhnin.test');
    expect(JSON.stringify(manifest)).not.toMatch(/userId|"email"/);
  });
});
