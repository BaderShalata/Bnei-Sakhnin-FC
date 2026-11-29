import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import { AuthService } from './auth.service';
import { PasswordService } from './password.service';
import type { PrismaService } from '@/shared/database/prisma.service';
import type { AuditService } from '@/shared/audit/audit.service';
import type { OutboxService } from '@/shared/outbox/outbox.service';
import type { TokenService } from './token.service';

/**
 * The lockout cycle against a real database.
 *
 * The unit test next door covers the arithmetic. This covers what the row actually holds
 * afterwards, because the first attempt at this fix was wrong in a way arithmetic alone
 * could not show: resetting the count when a lock had expired, without also clearing the
 * expired `lockedUntil`, meant every subsequent failure reset the count again and **the
 * account could never lock at all**. A permanent lockout replaced by no lockout.
 */
const audit = { record: () => Promise.resolve() } as unknown as AuditService;
const outbox = { enqueue: () => Promise.resolve() } as unknown as OutboxService;
const tokens = {
  issueForLogin: () => Promise.resolve({ accessToken: 'a', refreshToken: 'r', expiresIn: 1 }),
} as unknown as TokenService;

let service: AuthService;
const created: string[] = [];

beforeEach(() => {
  service = new AuthService(
    prisma as unknown as PrismaService,
    new PasswordService(),
    tokens,
    audit,
    outbox,
  );
});

afterAll(async () => {
  for (const email of created) {
    await prisma.user
      .update({
        where: { email },
        data: { status: 'suspended', passwordHash: '$argon2id$disabled-probe-account' },
      })
      .catch(() => undefined);
  }
  await closeDatabase();
});

const PASSWORD = 'Lockout-Probe-2026!';

/** A verified account, ready to log in. */
async function account(failedLoginCount: number, lockedUntil: Date | null): Promise<string> {
  const email = `lockout-probe-${randomUUID()}@sakhnin.test`;
  created.push(email);
  await service.register({ email, password: PASSWORD, locale: 'ar' });
  await prisma.user.update({
    where: { email },
    data: { emailVerifiedAt: new Date(), failedLoginCount, lockedUntil },
  });
  return email;
}

const row = (email: string) =>
  prisma.user.findUnique({
    where: { email },
    select: { failedLoginCount: true, lockedUntil: true },
  });

const wrongLogin = (email: string) =>
  service.login({ email, password: 'not-the-password' }).catch(() => undefined);

describe('after a lock has been served', () => {
  it('one wrong attempt does not lock the account again', async () => {
    // The whole finding. Before this, an attacker could hold an account locked forever with
    // one request every fifteen minutes, and the owner was refused even when correct.
    const email = await account(10, new Date(Date.now() - 1000));

    await wrongLogin(email);

    const after = await row(email);
    expect(after?.failedLoginCount).toBe(1);
    expect(after?.lockedUntil).toBeNull();
  });

  it('and the owner can still sign in', async () => {
    const email = await account(10, new Date(Date.now() - 1000));
    await wrongLogin(email);

    await expect(service.login({ email, password: PASSWORD })).resolves.toBeTruthy();
  });

  it('but the account can still be locked by ten fresh failures', async () => {
    // The trap. Clearing the count without clearing the stale lockedUntil made every
    // failure reset it, so the count never reached the limit and lockout stopped existing.
    const email = await account(9, new Date(Date.now() - 1000));

    // One failure takes the served-lock reset (count → 1), so nine more reach the limit.
    for (let i = 0; i < 10; i += 1) await wrongLogin(email);

    const after = await row(email);
    expect(after?.failedLoginCount).toBe(10);
    expect(after?.lockedUntil).not.toBeNull();
    expect(after?.lockedUntil?.getTime()).toBeGreaterThan(Date.now());
  });
});

describe('while a lock is running', () => {
  it('the correct password is still refused', async () => {
    const email = await account(10, new Date(Date.now() + 60_000));

    await expect(service.login({ email, password: PASSWORD })).rejects.toThrow();
  });

  it('and attempts during it do not extend it', async () => {
    // Otherwise an attacker could hold the lock open indefinitely by hammering it.
    const lockedUntil = new Date(Date.now() + 60_000);
    const email = await account(10, lockedUntil);

    await wrongLogin(email);

    const after = await row(email);
    expect(after?.failedLoginCount).toBe(10);
    expect(after?.lockedUntil?.getTime()).toBe(lockedUntil.getTime());
  });
});

describe('a successful login', () => {
  it('clears the counter, as it always did', async () => {
    const email = await account(5, null);

    await service.login({ email, password: PASSWORD });

    const after = await row(email);
    expect(after?.failedLoginCount).toBe(0);
    expect(after?.lockedUntil).toBeNull();
  });
});
