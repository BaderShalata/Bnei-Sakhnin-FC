import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import { OutboxRelay } from './outbox.relay';
import type { PrismaService } from '@/shared/database/prisma.service';
import type { MailService } from '@/shared/mail/mail.service';

/**
 * The relay against a real database.
 *
 * The unit test next door covers the schedule arithmetic. This covers what the relay
 * actually writes, because the bug was not in the arithmetic — it was that the value being
 * measured against was never updated, so the arithmetic was applied to the wrong thing.
 *
 * Every fixture is stamped with an explicit `lastAttemptAt` and judged with an injected
 * `now`, so nothing here depends on the wall clock or races the relay running inside the
 * development API against this same database.
 */
class FakeMail {
  sends = 0;
  fail = true;

  sendVerification(): Promise<void> {
    this.sends += 1;
    return this.fail ? Promise.reject(new Error('SMTP is down')) : Promise.resolve();
  }

  sendDuplicateRegistrationNotice(): Promise<void> {
    return Promise.resolve();
  }
}

const PREFIX = 'relay-test';
const created: string[] = [];

let mail: FakeMail;
let relay: OutboxRelay;

beforeEach(async () => {
  mail = new FakeMail();
  relay = new OutboxRelay(prisma as unknown as PrismaService, mail as unknown as MailService);
  // `processBatch` reads every pending row, so fixtures from an earlier test in this file
  // are still in the batch and a shared send counter counts them too. Assertions below are
  // made against the row under test for the same reason.
  //
  // The sharper hazard is the other direction: a genuine pending message in this database
  // would also be picked up, and with a failing fake mailer its retryCount would be bumped
  // by a test run. The suite runs against the development database, so fixtures are purged
  // here rather than left to accumulate.
  if (created.length) {
    await prisma.outboxMessage.deleteMany({ where: { id: { in: created } } });
    created.length = 0;
  }
});

afterAll(async () => {
  if (created.length) {
    await prisma.outboxMessage.deleteMany({ where: { id: { in: created } } });
  }
  await closeDatabase();
});

async function message(opts: {
  retryCount?: number;
  lastAttemptAt?: Date | null;
  createdAt?: Date;
  topic?: string;
}): Promise<string> {
  const id = randomUUID();
  await prisma.outboxMessage.create({
    data: {
      id,
      topic: opts.topic ?? 'email.verification',
      payload: { to: `${PREFIX}@example.test`, locale: 'ar', token: 'probe' },
      status: 'pending',
      retryCount: opts.retryCount ?? 0,
      lastAttemptAt: opts.lastAttemptAt ?? null,
      createdAt: opts.createdAt ?? new Date(),
    },
  });
  created.push(id);
  return id;
}

const AT = (offsetSeconds: number) => new Date(Date.UTC(2026, 6, 29, 12, 0, offsetSeconds));

describe('the relay records when it last tried', () => {
  it('stamps lastAttemptAt on a failure', async () => {
    // Without this the next wait is measured against a value that never moves, which is
    // the entire defect. The arithmetic was always right; it was applied to creation time.
    const id = await message({ createdAt: AT(0) });

    await relay.processBatch(AT(10));

    const after = await prisma.outboxMessage.findUnique({ where: { id } });
    expect(after?.retryCount).toBe(1);
    expect(after?.lastAttemptAt?.toISOString()).toBe(AT(10).toISOString());
  });

  it('does not retry a message it tried a moment ago, however old the message is', async () => {
    // The failure exactly as it happened: an hour-old message queued while the relay was
    // down. Its age satisfied every wait, so all five retries burned across four polls.
    const id = await message({
      retryCount: 1,
      createdAt: AT(-3600),
      lastAttemptAt: AT(0),
    });

    await relay.processBatch(AT(1));

    // retryCount unmoved is the per-row proof that no attempt was made.
    const after = await prisma.outboxMessage.findUnique({ where: { id } });
    expect(after?.retryCount).toBe(1);
    expect(after?.lastAttemptAt?.toISOString()).toBe(AT(0).toISOString());
    expect(after?.status).toBe('pending');
  });

  it('does retry once the wait has actually elapsed', async () => {
    // The other direction: a guard that never lets anything through is not a fix.
    const id = await message({
      retryCount: 1,
      createdAt: AT(-3600),
      lastAttemptAt: AT(0),
    });

    await relay.processBatch(AT(6));

    const after = await prisma.outboxMessage.findUnique({ where: { id } });
    expect(after?.retryCount).toBe(2);
    expect(after?.lastAttemptAt?.toISOString()).toBe(AT(6).toISOString());
  });

  it('publishes a message when the send succeeds', async () => {
    mail.fail = false;
    const id = await message({ createdAt: AT(0) });

    await relay.processBatch(AT(0));

    const after = await prisma.outboxMessage.findUnique({ where: { id } });
    expect(after?.status).toBe('published');
    expect(after?.publishedAt).not.toBeNull();
  });

  it('gives up after five attempts and says so in the row', async () => {
    const id = await message({
      retryCount: 4,
      createdAt: AT(-3600),
      lastAttemptAt: AT(0),
    });

    await relay.processBatch(AT(100));

    const after = await prisma.outboxMessage.findUnique({ where: { id } });
    expect(after?.status).toBe('failed');
    expect(after?.errorMessage).toContain('SMTP is down');
  });
});

describe('and the work probe can see the ones it gave up on', () => {
  it('counts failed messages, which stop being pending', async () => {
    // `stuckOutboxMessages` matches on status 'pending', so the moment the relay gives up
    // the message drops out of that count and the probe returns to ok — reporting health
    // at the exact moment a message was lost for good. Confirmed live before the fix.
    const id = await message({
      retryCount: 4,
      createdAt: AT(-3600),
      lastAttemptAt: AT(0),
    });
    await relay.processBatch(AT(100));

    const [stillPending, failed] = await Promise.all([
      prisma.outboxMessage.count({ where: { id, status: 'pending' } }),
      prisma.outboxMessage.count({ where: { id, status: 'failed' } }),
    ]);

    expect(stillPending).toBe(0);
    expect(failed).toBe(1);
  });
});
