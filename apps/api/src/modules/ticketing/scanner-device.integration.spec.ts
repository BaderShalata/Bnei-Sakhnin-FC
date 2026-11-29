import { afterAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import { ScannerDeviceService, hashDeviceToken } from './scanner-device.service';
import { ScannerDeviceGuard, SCANNER_DEVICE_HEADER } from './scanner-device.guard';
import type { PrismaService } from '@/shared/database/prisma.service';
import type { AuditService } from '@/shared/audit/audit.service';
import type { ExecutionContext } from '@nestjs/common';

/**
 * Scanner devices, against a real database.
 *
 * The acceptance criterion is one line — "a revoked scanner device cannot validate" — and it
 * is the whole reason a device exists as a thing separate from the operator's session.
 * Turnstile staff share a small number of scanner accounts, so the account is a useless
 * revocation unit: disabling it to deal with one lost handset closes every gate at once.
 */
const audit = { record: () => Promise.resolve() } as unknown as AuditService;
const service = () => new ScannerDeviceService(prisma as unknown as PrismaService, audit);

const devices: string[] = [];
const users: string[] = [];

afterAll(async () => {
  if (devices.length) {
    await prisma.ticketScan.deleteMany({ where: { deviceId: { in: devices } } });
    await prisma.scannerDevice.deleteMany({ where: { id: { in: devices } } });
  }
  if (users.length) {
    await prisma.user.updateMany({
      where: { id: { in: users } },
      data: { status: 'suspended', passwordHash: '$argon2id$disabled-probe-account' },
    });
  }
  await closeDatabase();
});

async function staff(): Promise<string> {
  const id = randomUUID();
  await prisma.user.create({
    data: { id, email: `device-probe-${id}@sakhnin.test`, passwordHash: '$argon2id$x' },
  });
  users.push(id);
  return id;
}

async function enrol(label = 'North gate — handset 1') {
  const device = await service().enrol(label, await staff());
  devices.push(device.id);
  return device;
}

/** The guard, driven the way Nest drives it. */
const contextWith = (token?: string): ExecutionContext => {
  const request: Record<string, unknown> = {
    headers: token ? { [SCANNER_DEVICE_HEADER]: token } : {},
  };
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
};

describe('enrolling a scanner', () => {
  it('returns a token that is not stored', async () => {
    // Stored as a SHA-256 hash, like refresh tokens: a leak of this table opens no gates.
    const device = await enrol();

    const row = await prisma.scannerDevice.findUnique({ where: { id: device.id } });

    expect(row?.tokenHash).toBe(hashDeviceToken(device.token));
    expect(JSON.stringify(row)).not.toContain(device.token);
  });

  it('lets an enrolled device through the guard', async () => {
    const device = await enrol();
    const guard = new ScannerDeviceGuard(service());

    await expect(guard.canActivate(contextWith(device.token))).resolves.toBe(true);
  });

  it('turns away a caller with no device header at all', async () => {
    // The operator's session is not enough on its own. That is the entire point.
    const guard = new ScannerDeviceGuard(service());

    await expect(guard.canActivate(contextWith())).rejects.toThrow(/not enrolled/i);
  });
});

describe('revoking a scanner', () => {
  it('stops it validating, immediately', async () => {
    const device = await enrol();
    const guard = new ScannerDeviceGuard(service());
    await expect(guard.canActivate(contextWith(device.token))).resolves.toBe(true);

    await service().revoke(device.id, 'Lost at the North gate', await staff());

    await expect(guard.canActivate(contextWith(device.token))).rejects.toThrow(
      /not enrolled/i,
    );
  });

  it('says the same thing about a revoked device as about an invented one', async () => {
    // Whoever is holding a device that has been revoked does not need to be told which of
    // the two it is.
    const device = await enrol();
    await service().revoke(device.id, 'Retired', await staff());
    const guard = new ScannerDeviceGuard(service());

    const revoked = await guard.canActivate(contextWith(device.token)).catch((e: Error) => e);
    const invented = await guard
      .canActivate(contextWith('not-a-real-token'))
      .catch((e: Error) => e);

    expect((revoked as Error).message).toBe((invented as Error).message);
  });

  it('refuses a revocation with no reason', async () => {
    // ck_scanner_devices_revocation says the same thing in the database. This says it in a
    // sentence, before the constraint has to.
    const device = await enrol();

    await expect(service().revoke(device.id, '  ', await staff())).rejects.toThrow(/why/i);
  });

  it('keeps the first reason when somebody revokes twice', async () => {
    // The first reason is the one that describes what actually happened. "Already revoked"
    // overwriting "Lost at the North gate, 14 August" loses the only useful record.
    const device = await enrol();
    await service().revoke(device.id, 'Lost at the North gate', await staff());

    await expect(service().revoke(device.id, 'Tidying up', await staff())).rejects.toThrow(
      /already revoked/i,
    );

    const row = await prisma.scannerDevice.findUnique({ where: { id: device.id } });
    expect(row?.revokedReason).toBe('Lost at the North gate');
  });
});
