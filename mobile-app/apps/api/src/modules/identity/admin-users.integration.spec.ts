import { afterAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import { AdminUsersController } from './admin-users.controller';
import { AuditService } from '@/shared/audit/audit.service';
import type { PrismaService } from '@/shared/database/prisma.service';
import type { AuthenticatedUser } from '@/shared/authz/authz.decorators';

/**
 * Admin account lookup, against a real database.
 *
 * Two properties carry the weight: a search finds accounts by a fragment of the address
 * without leaking the ones it should not, and **every search is written to the audit log
 * with who ran it** — looking up who holds an account is a privileged read of personal
 * data, and "who searched for whom" is a question a data-protection request may ask.
 */
const db = prisma as unknown as PrismaService;
const controller = () => new AdminUsersController(db, new AuditService(db));

const users: string[] = [];
const auditEntries: string[] = [];

afterAll(async () => {
  await prisma.auditLog.deleteMany({ where: { id: { in: auditEntries } } }).catch(() => {
    // Append-only: the trigger refuses DELETE. That is the log working, not a failure —
    // the probe entries stay, pointing at a search nobody can now identify.
  });
  await prisma.user.updateMany({
    where: { id: { in: users } },
    data: { status: 'suspended', passwordHash: '$argon2id$disabled-probe-account' },
  });
  await closeDatabase();
});

// A real row, because the audit log's actor is a foreign key — an audited action by a
// user who does not exist is exactly the state the constraint refuses.
let staff: AuthenticatedUser;

async function supporter(emailLocalPart: string): Promise<string> {
  const id = randomUUID();
  await prisma.user.create({
    data: {
      id,
      email: `${emailLocalPart}-${id.slice(0, 8)}@sakhnin.test`,
      passwordHash: '$argon2id$x',
      emailVerifiedAt: new Date(),
      profile: { create: { id: randomUUID(), displayName: 'Probe Supporter' } },
    },
  });
  users.push(id);
  return id;
}

describe('account lookup', () => {
  it('sets up a staff actor', async () => {
    const id = await supporter('lookup-staff');
    staff = { id, permissions: new Set(['user.read']) } as unknown as AuthenticatedUser;
  });

  it('refuses a search shorter than three characters', async () => {
    await expect(controller().search('ab', staff)).rejects.toThrow(/three characters/i);
  });

  it('finds an account by a fragment of its address', async () => {
    const marker = `find${randomUUID().slice(0, 6)}`;
    await supporter(marker);

    const results = await controller().search(marker, staff);
    expect(results).toHaveLength(1);
    expect(results[0]?.email).toContain(marker);
    expect(results[0]?.displayName).toBe('Probe Supporter');
  });

  it('records every search in the audit log, with the query and who ran it', async () => {
    const marker = `audited${randomUUID().slice(0, 6)}`;
    await controller().search(marker, staff);

    const entry = await prisma.auditLog.findFirst({
      where: { action: 'user.lookup', actorUserId: staff.id, reason: marker },
    });
    expect(entry).not.toBeNull();
    if (entry) auditEntries.push(entry.id);
  });

  it('counts only sessions that could still be presented', async () => {
    const marker = `sessions${randomUUID().slice(0, 6)}`;
    const userId = await supporter(marker);
    const now = Date.now();

    await prisma.userSession.createMany({
      data: [
        {
          id: randomUUID(),
          userId,
          refreshTokenHash: randomUUID().replace(/-/g, ''),
          tokenFamilyId: randomUUID(),
          expiresAt: new Date(now + 3_600_000),
        },
        // Expired — must not count.
        {
          id: randomUUID(),
          userId,
          refreshTokenHash: randomUUID().replace(/-/g, ''),
          tokenFamilyId: randomUUID(),
          expiresAt: new Date(now - 3_600_000),
        },
        // Revoked — must not count.
        {
          id: randomUUID(),
          userId,
          refreshTokenHash: randomUUID().replace(/-/g, ''),
          tokenFamilyId: randomUUID(),
          expiresAt: new Date(now + 3_600_000),
          revokedAt: new Date(now - 60_000),
        },
      ],
    });

    const results = await controller().search(marker, staff);
    expect(results[0]?.activeSessions).toBe(1);
  });
});
