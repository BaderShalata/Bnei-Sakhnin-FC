/**
 * Seed: roles and permissions.
 *
 * These are reference data, not test data (docs/DATABASE_ERD.md §14) — the real roles the
 * platform uses, seeded into every environment including production.
 *
 * Idempotent: safe to run repeatedly. Permissions removed from the catalogue are also
 * removed from roles, so revoking a capability in code actually revokes it in the
 * database rather than leaving a grant behind.
 *
 * Deliberately creates no users. Seeding an admin account with a known password is how
 * default credentials reach production; development accounts come from a separate,
 * explicitly development-only script.
 */
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';

import {
  ALL_PERMISSIONS,
  ROLE_DEFINITIONS,
  permissionDomain,
} from '../src/shared/authz/permissions';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  console.log('Seeding roles and permissions…');

  // 1. Permissions.
  for (const key of ALL_PERMISSIONS) {
    await prisma.permission.upsert({
      where: { key },
      update: { domain: permissionDomain(key) },
      create: { id: randomUUID(), key, domain: permissionDomain(key) },
    });
  }
  console.log(`  ${ALL_PERMISSIONS.length} permissions`);

  // Anything in the database but no longer in the catalogue is stale.
  const removed = await prisma.permission.deleteMany({
    where: { key: { notIn: [...ALL_PERMISSIONS] } },
  });
  if (removed.count > 0) console.log(`  removed ${removed.count} stale permission(s)`);

  // 2. Roles and their grants.
  for (const definition of ROLE_DEFINITIONS) {
    const role = await prisma.role.upsert({
      where: { key: definition.key },
      update: {
        name: definition.name,
        description: definition.description,
        isSystem: definition.isSystem,
      },
      create: {
        id: randomUUID(),
        key: definition.key,
        name: definition.name,
        description: definition.description,
        isSystem: definition.isSystem,
      },
    });

    const permissionRows = await prisma.permission.findMany({
      where: { key: { in: [...definition.permissions] } },
      select: { id: true },
    });

    // Replace the grant set wholesale, so a permission removed from the definition is
    // genuinely revoked rather than silently retained.
    await prisma.rolePermission.deleteMany({
      where: { roleId: role.id, permissionId: { notIn: permissionRows.map((p) => p.id) } },
    });

    if (permissionRows.length > 0) {
      await prisma.rolePermission.createMany({
        data: permissionRows.map((p) => ({ roleId: role.id, permissionId: p.id })),
        skipDuplicates: true,
      });
    }

    console.log(
      `  ${definition.key.padEnd(21)} ${String(definition.permissions.length).padStart(2)} permission(s)`,
    );
  }

  console.log('Done.');
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
