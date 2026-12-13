import { afterAll, describe, expect, it } from 'vitest';
import { createHash, randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import { PasswordResetService, MAX_REQUESTS_PER_HOUR } from './password-reset.service';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';
import { OutboxService } from '@/shared/outbox/outbox.service';
import type { PrismaService } from '@/shared/database/prisma.service';
import type { AuditService } from '@/shared/audit/audit.service';

/**
 * Password reset, against a real database.
 *
 * This was a launch blocker for a reason that reads as obvious once written down: a supporter
 * who forgot their password had no way back into their account. The tests that matter here are
 * the ones about what a reset *does to everything else* — sessions, the lockout counter, the
 * verification state — because those are the parts somebody implementing this in a hurry
 * leaves out.
 */
const audit = { record: () => Promise.resolve() } as unknown as AuditService;
const db = prisma as unknown as PrismaService;

const service = () =>
  new PasswordResetService(
    db,
    new PasswordService(),
    // Only `revokeAllForUser` is exercised, and that touches Prisma alone — the JWT half
    // of TokenService is never reached from a reset.
    new TokenService({} as never, db),
    new OutboxService(db),
    audit,
  );

const users: string[] = [];

afterAll(async () => {
  if (users.length) {
    await prisma.passwordResetToken.deleteMany({ where: { userId: { in: users } } });
    await prisma.userSession.deleteMany({ where: { userId: { in: users } } });
    await prisma.outboxMessage.deleteMany({
      where: { topic: { in: ['email.password_reset', 'email.password_changed'] } },
    });
    await prisma.user.updateMany({
      where: { id: { in: users } },
      data: { status: 'suspended', passwordHash: '$argon2id$disabled-probe-account' },
    });
  }
  await closeDatabase();
});

async function supporter(
  over: Record<string, unknown> = {},
): Promise<{ id: string; email: string }> {
  const id = randomUUID();
  const email = `reset-probe-${id}@sakhnin.test`;
  await prisma.user.create({
    data: {
      id,
      email,
      passwordHash: '$argon2id$original',
      emailVerifiedAt: new Date(),
      ...over,
    },
  });
  users.push(id);
  return { id, email };
}

/** Reads the token straight out of the queued email, the way a supporter would. */
async function tokenFor(userId: string): Promise<string> {
  const message = await prisma.outboxMessage.findFirst({
    where: { topic: 'email.password_reset' },
    orderBy: { createdAt: 'desc' },
  });
  const payload = message?.payload as { to: string; token: string } | undefined;
  if (!payload) throw new Error('No reset email was queued');
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (payload.to !== user?.email) throw new Error('Reset email went to the wrong address');
  return payload.token;
}

async function session(userId: string): Promise<string> {
  const id = randomUUID();
  await prisma.userSession.create({
    data: {
      id,
      userId,
      refreshTokenHash: createHash('sha256').update(randomUUID()).digest('hex'),
      tokenFamilyId: randomUUID(),
      expiresAt: new Date(Date.now() + 30 * 86_400_000),
    },
  });
  return id;
}

describe('asking for a link', () => {
  it('queues one for a real address', async () => {
    const user = await supporter();

    await service().request(user.email, '198.51.100.4');

    const token = await tokenFor(user.id);
    expect(token).toBeTruthy();
    const stored = await prisma.passwordResetToken.findFirst({ where: { userId: user.id } });
    // Hashed, never stored in the clear. A leak of this table must not yield a working link,
    // which would be worse than a leaked password hash because it needs no cracking.
    expect(stored?.tokenHash).toBe(createHash('sha256').update(token).digest('hex'));
    expect(JSON.stringify(stored)).not.toContain(token);
  });

  it('says nothing about an address that does not exist', async () => {
    // Same call, same absence of an exception. The response body is identical in the
    // controller; what is verified here is that nothing is written and nothing throws.
    const before = await prisma.passwordResetToken.count();

    await expect(
      service().request(`nobody-${randomUUID()}@sakhnin.test`, undefined),
    ).resolves.toBeUndefined();

    expect(await prisma.passwordResetToken.count()).toBe(before);
  });

  it('takes about as long either way', async () => {
    // The floor is what makes the endpoint stop being an enumeration oracle: the work for a
    // known address and an unknown one differs by tens of milliseconds, which is comfortably
    // measurable over a few hundred requests.
    const user = await supporter();

    const knownStart = Date.now();
    await service().request(user.email, undefined);
    const known = Date.now() - knownStart;

    const unknownStart = Date.now();
    await service().request(`nobody-${randomUUID()}@sakhnin.test`, undefined);
    const unknown = Date.now() - unknownStart;

    expect(known).toBeGreaterThanOrEqual(240);
    expect(unknown).toBeGreaterThanOrEqual(240);
  });

  it('gives a suspended account nothing, and does not say so', async () => {
    const user = await supporter({ status: 'suspended' });

    await service().request(user.email, undefined);

    expect(await prisma.passwordResetToken.count({ where: { userId: user.id } })).toBe(0);
  });

  it('invalidates the previous link when a second is asked for', async () => {
    // What a supporter expects, and it stops a stack of working links accumulating in an
    // inbox somebody else may later reach.
    const user = await supporter();
    await service().request(user.email, undefined);
    const first = await tokenFor(user.id);

    await service().request(user.email, undefined);

    await expect(service().reset(first, 'a passphrase you remember')).rejects.toThrow(
      /already been used/i,
    );
  });

  it('stops obliging after five in an hour', async () => {
    // Per account rather than per address, so somebody hammering this for one supporter
    // cannot fill their inbox.
    const user = await supporter();
    for (let i = 0; i < MAX_REQUESTS_PER_HOUR; i += 1) {
      await service().request(user.email, undefined);
    }
    const before = await prisma.passwordResetToken.count({ where: { userId: user.id } });

    await service().request(user.email, undefined);

    expect(await prisma.passwordResetToken.count({ where: { userId: user.id } })).toBe(before);
  });
});

describe('using a link', () => {
  it('changes the password', async () => {
    const user = await supporter();
    await service().request(user.email, undefined);
    const token = await tokenFor(user.id);

    await service().reset(token, 'a passphrase you remember');

    const row = await prisma.user.findUnique({ where: { id: user.id } });
    expect(row?.passwordHash).not.toBe('$argon2id$original');
    expect(row?.passwordHash).toContain('argon2id');
  });

  it('signs every device out', async () => {
    // The one that makes the whole feature worth having. Somebody resetting a password is
    // usually somebody who thinks their account has been taken, and leaving the attacker's
    // session alive is the default if nobody writes the line.
    const user = await supporter();
    const one = await session(user.id);
    const two = await session(user.id);
    await service().request(user.email, undefined);

    await service().reset(await tokenFor(user.id), 'a passphrase you remember');

    const live = await prisma.userSession.count({
      where: { id: { in: [one, two] }, revokedAt: null },
    });
    expect(live).toBe(0);
  });

  it('clears a lockout', async () => {
    // A reset is the way out of one. Leaving the counter set means a supporter who has just
    // proved control of the address still cannot sign in.
    const user = await supporter({
      failedLoginCount: 9,
      lockedUntil: new Date(Date.now() + 3600_000),
    });
    await service().request(user.email, undefined);

    await service().reset(await tokenFor(user.id), 'a passphrase you remember');

    const row = await prisma.user.findUnique({ where: { id: user.id } });
    expect(row?.failedLoginCount).toBe(0);
    expect(row?.lockedUntil).toBeNull();
  });

  it('verifies the address at the same time', async () => {
    // Somebody who can read the inbox has proved what the verification email asks them to
    // prove. Making them do it twice is friction with no security in it.
    const user = await supporter({ emailVerifiedAt: null });
    await service().request(user.email, undefined);

    await service().reset(await tokenFor(user.id), 'a passphrase you remember');

    const row = await prisma.user.findUnique({ where: { id: user.id } });
    expect(row?.emailVerifiedAt).not.toBeNull();
  });

  it('tells the supporter afterwards, on the address that changed', async () => {
    // By the time this arrives the change has happened, so the only useful content is how to
    // reach somebody who can undo it.
    const user = await supporter();
    await service().request(user.email, undefined);

    await service().reset(await tokenFor(user.id), 'a passphrase you remember');

    const notice = await prisma.outboxMessage.findFirst({
      where: { topic: 'email.password_changed' },
      orderBy: { createdAt: 'desc' },
    });
    expect((notice?.payload as { to: string }).to).toBe(user.email);
  });

  it('refuses the same link twice', async () => {
    const user = await supporter();
    await service().request(user.email, undefined);
    const token = await tokenFor(user.id);
    await service().reset(token, 'a passphrase you remember');

    await expect(service().reset(token, 'a different passphrase entirely')).rejects.toThrow(
      /already been used/i,
    );
  });

  it('refuses an expired one, and says so', async () => {
    // At this point the caller is holding a token, so saying why is not an enumeration risk —
    // and refusing without a reason sends them round the loop to make another dead link.
    //
    // Driven by moving the clock rather than by back-dating the row: `ck_password_reset_window`
    // refuses an expiry before the creation time, which is the constraint doing its job. The
    // first version of this test tried it and the database said no.
    const user = await supporter();
    await service().request(user.email, undefined);
    const token = await tokenFor(user.id);

    const twoHoursLater = new Date(Date.now() + 2 * 3600_000);
    await expect(
      service().reset(token, 'a passphrase you remember', twoHoursLater),
    ).rejects.toThrow(/expired/i);
  });

  it('refuses an invented one', async () => {
    await expect(
      service().reset('not-a-real-token', 'a passphrase you remember'),
    ).rejects.toThrow(/not valid/i);
  });

  it('refuses a link belonging to an account that has since been suspended', async () => {
    const user = await supporter();
    await service().request(user.email, undefined);
    const token = await tokenFor(user.id);
    await prisma.user.update({ where: { id: user.id }, data: { status: 'suspended' } });

    await expect(service().reset(token, 'a passphrase you remember')).rejects.toThrow(
      /not valid/i,
    );
  });
});
