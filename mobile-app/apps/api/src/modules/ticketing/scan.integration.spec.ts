import { afterAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import { ScanService, manifestHash } from './scan.service';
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
  // Scans first, and keyed on the probe operators rather than on the tickets: a refused scan
  // has no ticket attached, so deleting by ticket would leave those rows behind for ever.
  if (users.length) {
    await prisma.ticketScan.deleteMany({ where: { operatorUserId: { in: users } } });
  }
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

/** A real second fixture — the scanner is always configured for a match that exists. */
async function otherMatch(notThisOne: string): Promise<string> {
  const match = await prisma.match.findFirst({
    where: { id: { not: notThisOne } },
    select: { id: true },
  });
  if (!match) throw new Error('Seed at least two matches first');
  return match.id;
}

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

    const result = await service().scan(token, await otherMatch(t.matchId), {
      id: t.operatorId,
    });

    expect(result.result).toBe('wrong_match');
  });

  it('leaves the ticket usable when the scan was refused', async () => {
    // A wrong-gate scan must not burn the ticket. The supporter walks to the right gate.
    const t = await issuedTicket();
    const token = tokens.issue(t.nonce, t.matchId, future());
    await service().scan(token, await otherMatch(t.matchId), { id: t.operatorId });

    const result = await service().scan(token, t.matchId, { id: t.operatorId });

    expect(result.result).toBe('admitted');
  });

  it('refuses to scan for a fixture that does not exist', async () => {
    // A gate configured for nothing is a misconfigured device, not a scan outcome, and it
    // must be loud rather than reading as `wrong_match` for everyone in the queue. Both of
    // the wrong-fixture tests above used to invent a match id, which passed while recording
    // scans attributed to no fixture at all.
    const t = await issuedTicket();
    const token = tokens.issue(t.nonce, t.matchId, future());

    await expect(service().scan(token, randomUUID(), { id: t.operatorId })).rejects.toThrow(
      /match/i,
    );
  });
});

describe('the offline manifest', () => {
  it('carries hashes and the public key, and no nonce', async () => {
    // This test used to be named "carries hashes" and assert `manifest.nonces` contained the
    // nonce — which is what the code did, under a docstring promising hashes. A manifest sits
    // on the phone most likely to be lost at a stadium, and a nonce in it is a working
    // ticket; a hash answers the only question the scanner has and is worth nothing to
    // whoever picks the device up.
    const t = await issuedTicket();

    const manifest = await service().manifest(t.matchId);

    expect(manifest.hashes).toContain(manifestHash(t.nonce));
    expect(manifest.hashes).not.toContain(t.nonce);
    expect(JSON.stringify(manifest)).not.toContain(t.nonce);
    expect(manifest.publicKey).toContain('PUBLIC KEY');
    expect(JSON.stringify(manifest)).not.toContain('@sakhnin.test');
    expect(JSON.stringify(manifest)).not.toMatch(/userId|"email"/);
  });

  it('leaves out a ticket that has already been used', async () => {
    // Otherwise a scanner that went offline after the manifest was cut would keep admitting
    // a ticket somebody had already walked in on.
    const t = await issuedTicket();
    const token = tokens.issue(t.nonce, t.matchId, future());
    await service().scan(token, t.matchId, { id: t.operatorId });

    const manifest = await service().manifest(t.matchId);

    expect(manifest.hashes).not.toContain(manifestHash(t.nonce));
  });
});

describe('reconciling scans a gate made with no network', () => {
  it('records an offline admission and marks the ticket used', async () => {
    const t = await issuedTicket();
    const token = tokens.issue(t.nonce, t.matchId, future());

    const [result] = await service().reconcile(
      t.matchId,
      [
        {
          clientScanId: randomUUID(),
          token,
          scannedAt: new Date(Date.now() - 600_000),
          gate: 'South 1',
        },
      ],
      { id: t.operatorId },
    );

    expect(result?.result).toBe('admitted');
    const ticket = await prisma.ticket.findFirst({ where: { tokenNonce: t.nonce } });
    expect(ticket?.status).toBe('used');
    expect(ticket?.usedGate).toBe('South 1');
  });

  it('gives the admission to the gate that scanned first, whatever order they upload in', async () => {
    // Two gates, both offline, the same screenshot. Whichever steward finds signal first is
    // noise; the time on the turnstile is the fact.
    const t = await issuedTicket();
    const token = tokens.issue(t.nonce, t.matchId, future());
    const early = new Date(Date.now() - 900_000);
    const late = new Date(Date.now() - 300_000);

    const results = await service().reconcile(
      t.matchId,
      [
        { clientScanId: randomUUID(), token, scannedAt: late, gate: 'South 1' },
        { clientScanId: randomUUID(), token, scannedAt: early, gate: 'North 3' },
      ],
      { id: t.operatorId },
    );

    const byGate = await prisma.ticketScan.findMany({
      where: { clientScanId: { in: results.map((r) => r.clientScanId) } },
      select: { gate: true, result: true },
    });
    expect(byGate.find((s) => s.gate === 'North 3')?.result).toBe('admitted');
    expect(byGate.find((s) => s.gate === 'South 1')?.result).toBe('already_used');

    const ticket = await prisma.ticket.findFirst({ where: { tokenNonce: t.nonce } });
    expect(ticket?.usedGate).toBe('North 3');
  });

  it('reports the duplicate rather than swallowing it', async () => {
    // The device already let this person in. Hiding the conflict means nobody ever finds out.
    const t = await issuedTicket();
    const token = tokens.issue(t.nonce, t.matchId, future());
    await service().scan(token, t.matchId, { id: t.operatorId, gate: 'North 3' });

    const [result] = await service().reconcile(
      t.matchId,
      [{ clientScanId: randomUUID(), token, scannedAt: new Date(), gate: 'South 1' }],
      { id: t.operatorId },
    );

    expect(result?.result).toBe('already_used');
    expect(result?.conflict?.firstGate).toBe('North 3');
    expect(result?.conflict?.firstUsedAt).toBeTruthy();
  });

  it('lands once when the same batch is delivered twice', async () => {
    // The stadium network dropping mid-upload is the ordinary case. A retry that admitted a
    // second time, or recorded a second row, would make every count wrong.
    const t = await issuedTicket();
    const token = tokens.issue(t.nonce, t.matchId, future());
    const clientScanId = randomUUID();
    const scan = { clientScanId, token, scannedAt: new Date(), gate: 'North 3' };

    const first = await service().reconcile(t.matchId, [scan], { id: t.operatorId });
    const second = await service().reconcile(t.matchId, [scan], { id: t.operatorId });

    expect(first[0]?.result).toBe('admitted');
    // The replay returns what was decided the first time, not a fresh "already used" that
    // would read as a duplicate entry attempt.
    expect(second[0]?.result).toBe('admitted');
    expect(await prisma.ticketScan.count({ where: { clientScanId } })).toBe(1);
  });

  it('keeps the rest of the batch when one scan is a forgery', async () => {
    // Forty people are already inside. Discarding thirty-nine good records because the ninth
    // was malformed does not un-let them in.
    const good = await issuedTicket();
    const token = tokens.issue(good.nonce, good.matchId, future());

    const results = await service().reconcile(
      good.matchId,
      [
        { clientScanId: randomUUID(), token: 'not.a.token', scannedAt: new Date() },
        { clientScanId: randomUUID(), token, scannedAt: new Date() },
      ],
      { id: good.operatorId },
    );

    expect(results.map((r) => r.result).sort()).toEqual(['admitted', 'invalid']);
  });

  it('honours the token as it stood at the turnstile, not at the upload', async () => {
    // A two-hour outage must not retroactively invalidate a ticket that was good when it was
    // presented. The supporter is already in the ground.
    const t = await issuedTicket();
    const expired = new Date(Date.now() - 3_600_000);
    const token = tokens.issue(t.nonce, t.matchId, expired);

    const [result] = await service().reconcile(
      t.matchId,
      [
        {
          clientScanId: randomUUID(),
          token,
          scannedAt: new Date(expired.getTime() - 600_000),
        },
      ],
      { id: t.operatorId },
    );

    expect(result?.result).toBe('admitted');
  });
});
