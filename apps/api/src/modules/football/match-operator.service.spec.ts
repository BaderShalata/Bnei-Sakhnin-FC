import { describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '@/shared/database/prisma.service';
import type { AuditService } from '@/shared/audit/audit.service';
import type { ApiFootballClient } from './feed/api-football.client';
import { MatchOperatorService } from './match-operator.service';

/**
 * The match console and the live data feed sharing a match.
 *
 * Two writers recording the same goal is how 1–0 becomes 2–0, so the rule is that the
 * console's first entry takes the match over, and the takeover is the first thing in the
 * entry's transaction — before the event is written — so it takes the match row's lock
 * before anything else does. The feed takes the same lock before every write
 * (feed-import.integration.spec.ts covers what it does once it sees the takeover).
 */

function harness(taken: number) {
  const calls: string[] = [];
  const tx = {
    match: {
      updateMany: vi.fn(() => {
        calls.push('takeover');
        return Promise.resolve({ count: taken });
      }),
      update: vi.fn(() => {
        calls.push('match.update');
        return Promise.resolve({});
      }),
      findUniqueOrThrow: vi.fn(() =>
        Promise.resolve({ homeTeamId: 'home', awayTeamId: 'away' }),
      ),
    },
    matchEvent: {
      create: vi.fn(() => {
        calls.push('event.create');
        return Promise.resolve({});
      }),
      findMany: vi.fn(() => Promise.resolve([{ type: 'goal', teamId: 'home' }])),
    },
  };
  const prisma = {
    match: {
      findUnique: vi.fn(() =>
        Promise.resolve({ id: 'm1', homeTeamId: 'home', awayTeamId: 'away' }),
      ),
    },
    $transaction: vi.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { record: vi.fn(() => Promise.resolve()) };
  const service = new MatchOperatorService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
    { enabled: true } as unknown as ApiFootballClient,
  );
  return { service, tx, audit, calls };
}

describe('MatchOperatorService and the live data feed', () => {
  it("takes a feed match over before writing the operator's first event", async () => {
    const { service, tx, audit, calls } = harness(1);

    await service.addEvent('m1', { type: 'goal', minute: 30, teamId: 'home' }, 'user-1');

    expect(calls.slice(0, 2)).toEqual(['takeover', 'event.create']);
    expect(tx.match.updateMany).toHaveBeenCalledWith({
      where: { id: 'm1', externalRef: { startsWith: 'api-football:' }, feedPausedAt: null },
      data: { feedPausedAt: expect.any(Date) as Date },
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'match.feed_taken_over', entityId: 'm1' }),
      tx,
    );
  });

  it('records no takeover for a match the feed does not have, or no longer has', async () => {
    const { service, audit } = harness(0);

    await service.addEvent('m1', { type: 'goal', minute: 30, teamId: 'home' }, 'user-1');

    const actions = (audit.record.mock.calls as unknown as [{ action: string }][]).map(
      ([entry]) => entry.action,
    );
    expect(actions).toEqual(['match.event_added']);
  });

  it('takes the match over on a status change and a minute change too', async () => {
    const status = harness(1);
    await status.service.setStatus('m1', 'half_time', 'user-1');
    expect(status.calls[0]).toBe('takeover');

    const minute = harness(1);
    await minute.service.setMinute('m1', 44, 'user-1');
    expect(minute.calls).toEqual(['takeover', 'match.update']);
  });
});
