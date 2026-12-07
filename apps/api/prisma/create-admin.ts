/**
 * Creates or promotes an administrator.
 *
 *   npm run create-admin -w @sakhnin/api -- --email you@club.test --role super_admin
 *
 * The password must be at least 12 characters unless --allow-short-password is passed.
 *
 * The password comes from ADMIN_PASSWORD in the environment, never from an argument —
 * arguments land in shell history and in the process list, where any other user on the
 * machine can read them.
 *
 * The seed deliberately creates no users (see prisma/seed.ts). This script exists so that
 * creating an administrator is always a deliberate act with a password someone chose,
 * rather than a default credential that ships to production because nobody noticed it.
 */
import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';
import { uuidv7 } from '../src/shared/database/uuid';

import { ROLE_DEFINITIONS } from '../src/shared/authz/permissions';

const prisma = new PrismaClient();

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv[index + 1];
}

async function main(): Promise<void> {
  const email = arg('email');
  const roleKey = arg('role') ?? 'super_admin';
  const password = process.env.ADMIN_PASSWORD;

  if (!email) throw new Error('Missing --email');
  if (!password) {
    throw new Error(
      'Set ADMIN_PASSWORD in the environment.\n' +
        '  ADMIN_PASSWORD="$(openssl rand -base64 24)" npm run create-admin -w @sakhnin/api -- --email you@club.test',
    );
  }
  // Twelve is what supporters must choose at sign-up. A shorter one is the operator's
  // explicit call, never the default.
  if (password.length < 12 && !process.argv.includes('--allow-short-password')) {
    throw new Error(
      'ADMIN_PASSWORD must be at least 12 characters (or pass --allow-short-password)',
    );
  }

  if (!ROLE_DEFINITIONS.some((r) => r.key === roleKey)) {
    throw new Error(
      `Unknown role "${roleKey}". Known roles: ${ROLE_DEFINITIONS.map((r) => r.key).join(', ')}`,
    );
  }

  const role = await prisma.role.findUnique({ where: { key: roleKey }, select: { id: true } });
  if (!role)
    throw new Error(`Role "${roleKey}" is not seeded. Run: npm run db:seed -w @sakhnin/api`);

  const passwordHash = await argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });

  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });

  const user = existing
    ? await prisma.user.update({
        where: { id: existing.id },
        data: {
          passwordHash,
          // Verified outright: this address was chosen by an operator at the command line,
          // not claimed by a stranger through the public sign-up form.
          emailVerifiedAt: new Date(),
          status: 'active',
          failedLoginCount: 0,
          lockedUntil: null,
        },
      })
    : await prisma.user.create({
        data: {
          id: uuidv7(),
          email,
          passwordHash,
          emailVerifiedAt: new Date(),
          preferredLocale: 'ar',
          profile: { create: { id: uuidv7(), displayName: email.split('@')[0] ?? email } },
          notificationPreferences: { create: { id: uuidv7() } },
        },
      });

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: user.id, roleId: role.id } },
    update: {},
    create: {
      userId: user.id,
      roleId: role.id,
      grantReason: 'created via create-admin script',
    },
  });

  await prisma.auditLog.create({
    data: {
      id: uuidv7(),
      action: existing ? 'user.admin_promoted' : 'user.admin_created',
      entityType: 'user',
      entityId: user.id,
      reason: `role ${roleKey} granted via create-admin script`,
    },
  });

  console.log(`${existing ? 'Updated' : 'Created'} ${email} with role ${roleKey}.`);
  console.log('The password was read from ADMIN_PASSWORD and is not echoed here.');
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
