import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import { AuthService } from './auth.service';
import { PasswordService } from './password.service';
import { OUTBOX_TOPICS } from '@/shared/outbox/outbox.service';
import type { PrismaService } from '@/shared/database/prisma.service';
import type { AuditService } from '@/shared/audit/audit.service';
import type { OutboxService } from '@/shared/outbox/outbox.service';
import type { TokenService } from './token.service';

/**
 * A supporter who never received their verification link.
 *
 * They were in a dead end with no way out anywhere in the system. The address is taken, so
 * registering again did nothing and still answered `verification_sent`. Login refuses an
 * unverified account. There is no resend endpoint, no password reset, and no user
 * management screen in the admin. **A 24-hour link that went astray meant the account could
 * never be used.**
 *
 * Confirmed against the running stack before the fix: register, expire the link, register
 * again — 202 `verification_sent`, and the stored expiry still in the past.
 *
 * The compounding matters. The outbox relay gives up on an email after 90 seconds of SMTP
 * trouble, so "never received it" is not a rare case — it is the ordinary consequence of a
 * deploy at the wrong moment.
 */
const enqueued: { topic: string; payload: Record<string, unknown> }[] = [];

const outbox = {
  enqueue: (topic: string, payload: Record<string, unknown>) => {
    enqueued.push({ topic, payload });
    return Promise.resolve();
  },
} as unknown as OutboxService;

const audit = { record: () => Promise.resolve() } as unknown as AuditService;
const tokens = {} as TokenService;

let service: AuthService;
const createdEmails: string[] = [];

beforeEach(() => {
  enqueued.length = 0;
  service = new AuthService(
    prisma as unknown as PrismaService,
    new PasswordService(),
    tokens,
    audit,
    outbox,
  );
});

afterAll(async () => {
  for (const email of createdEmails) {
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (!user) continue;
    await prisma.userRole.deleteMany({ where: { userId: user.id } });
    await prisma.notificationPreference.deleteMany({ where: { userId: user.id } });
    await prisma.userProfile.deleteMany({ where: { userId: user.id } });
    // Audit rows are append-only and cannot be removed, so the user row stays too — the
    // foreign key from audit_logs.actor_user_id would refuse the delete. Neutralised
    // instead, which is the same treatment every probe account gets.
    await prisma.user.update({
      where: { id: user.id },
      data: { status: 'suspended', passwordHash: '$argon2id$disabled-probe-account' },
    });
  }
  await closeDatabase();
});

function address(): string {
  const email = `resend-probe-${randomUUID()}@sakhnin.test`;
  createdEmails.push(email);
  return email;
}

const PASSWORD = 'Supporter-Probe-2026!';

describe('registering again for an address that was never verified', () => {
  it('issues a fresh link instead of doing nothing', async () => {
    const email = address();
    await service.register({ email, password: PASSWORD, locale: 'ar' });
    const first = await prisma.user.findUnique({
      where: { email },
      select: { emailVerificationTokenHash: true },
    });

    enqueued.length = 0;
    await service.register({ email, password: PASSWORD, locale: 'ar' });

    const second = await prisma.user.findUnique({
      where: { email },
      select: { emailVerificationTokenHash: true, emailVerificationExpiresAt: true },
    });
    expect(second?.emailVerificationTokenHash).not.toBe(first?.emailVerificationTokenHash);
    expect(second?.emailVerificationExpiresAt?.getTime()).toBeGreaterThan(Date.now());
    expect(enqueued.map((e) => e.topic)).toContain(OUTBOX_TOPICS.EMAIL_VERIFICATION);
  });

  it('works when the previous link has already expired', async () => {
    // The case that actually strands people: they come back tomorrow.
    const email = address();
    await service.register({ email, password: PASSWORD, locale: 'ar' });
    await prisma.user.update({
      where: { email },
      data: { emailVerificationExpiresAt: new Date(Date.now() - 60_000) },
    });

    await service.register({ email, password: PASSWORD, locale: 'ar' });

    const after = await prisma.user.findUnique({
      where: { email },
      select: { emailVerificationExpiresAt: true },
    });
    expect(after?.emailVerificationExpiresAt?.getTime()).toBeGreaterThan(Date.now());
  });

  it('does not accept a new password', async () => {
    // Otherwise anyone could overwrite the credentials of an unverified account and wait
    // for the real owner to click the link, handing over an account they had created.
    const email = address();
    await service.register({ email, password: PASSWORD, locale: 'ar' });
    const before = await prisma.user.findUnique({
      where: { email },
      select: { passwordHash: true },
    });

    await service.register({ email, password: 'Attacker-Chosen-2026!', locale: 'ar' });

    const after = await prisma.user.findUnique({
      where: { email },
      select: { passwordHash: true },
    });
    expect(after?.passwordHash).toBe(before?.passwordHash);
  });

  it('retires the previous link', async () => {
    // Two live links widen the window on a token that may be sitting in an inbox someone
    // else can read.
    const email = address();
    await service.register({ email, password: PASSWORD, locale: 'ar' });
    const first = await prisma.user.findUnique({
      where: { email },
      select: { emailVerificationTokenHash: true },
    });

    await service.register({ email, password: PASSWORD, locale: 'ar' });

    const stillValid = await prisma.user.count({
      where: { emailVerificationTokenHash: first?.emailVerificationTokenHash ?? '' },
    });
    expect(stillValid).toBe(0);
  });
});

describe('and for an address that is verified', () => {
  it('sends the duplicate-registration notice, not a new link', async () => {
    // The enumeration-safe behaviour must survive. A verified account is somebody else's,
    // and the correct signal goes to its owner.
    const email = address();
    await service.register({ email, password: PASSWORD, locale: 'ar' });
    await prisma.user.update({
      where: { email },
      data: { emailVerifiedAt: new Date(), emailVerificationTokenHash: null },
    });

    enqueued.length = 0;
    await service.register({ email, password: PASSWORD, locale: 'ar' });

    expect(enqueued.map((e) => e.topic)).toEqual([OUTBOX_TOPICS.EMAIL_DUPLICATE_REGISTRATION]);
  });

  it('leaves the verified account untouched', async () => {
    const email = address();
    await service.register({ email, password: PASSWORD, locale: 'ar' });
    await prisma.user.update({
      where: { email },
      data: { emailVerifiedAt: new Date(), emailVerificationTokenHash: null },
    });

    await service.register({ email, password: 'Attacker-Chosen-2026!', locale: 'ar' });

    const after = await prisma.user.findUnique({
      where: { email },
      select: { emailVerificationTokenHash: true },
    });
    // No new link for an account that is already someone's.
    expect(after?.emailVerificationTokenHash).toBeNull();
  });
});
