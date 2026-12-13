import { Injectable } from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'node:crypto';

import { PrismaService } from '@/shared/database/prisma.service';
import { AuditService } from '@/shared/audit/audit.service';
import { AppError } from '@/shared/errors/error-codes';

export interface EnrolledDevice {
  id: string;
  label: string;
  /** Shown once. Not stored, not recoverable, not sent again. */
  token: string;
}

export interface DeviceSummary {
  id: string;
  label: string;
  revokedAt: string | null;
  revokedReason: string | null;
  lastSeenAt: string | null;
  createdAt: string;
  scanCount: number;
}

/** SHA-256 hex. The same shape as refresh tokens, for the same reason. */
export const hashDeviceToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

/**
 * Scanner devices — enrolment, revocation, and the check at the gate.
 *
 * The device is a second factor on top of the operator's session, and it answers a scenario
 * the session cannot. Turnstile staff share a small number of scanner accounts, because
 * issuing one per steward per match is not something a club can operate. That makes the
 * account a poor revocation unit: disabling it to deal with one lost phone locks out every
 * gate at once, mid-match. The device is the right unit — revoking it stops exactly one
 * handset and nothing else.
 *
 * Revocation is deliberately one-way. A device that has been out of the club's control is
 * not a device anybody should be able to re-admit from a web form; enrol a new one, which
 * costs thirty seconds and leaves a record of both events.
 */
@Injectable()
export class ScannerDeviceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async enrol(label: string, issuedByUserId: string): Promise<EnrolledDevice> {
    // 24 bytes rather than 16: this is a bearer credential that lives on a shared handset
    // for a season, and it is never typed under time pressure — it is pasted once.
    const token = randomBytes(24).toString('base64url');
    const id = randomUUID();

    await this.prisma.scannerDevice.create({
      data: { id, label, tokenHash: hashDeviceToken(token), issuedByUserId },
    });

    await this.audit.record({
      action: 'scanner_device.enrol',
      entityType: 'scanner_device',
      entityId: id,
      actorUserId: issuedByUserId,
      afterState: { label },
    });

    return { id, label, token };
  }

  async list(): Promise<DeviceSummary[]> {
    const devices = await this.prisma.scannerDevice.findMany({
      orderBy: [{ revokedAt: 'asc' }, { createdAt: 'desc' }],
      include: { _count: { select: { scans: true } } },
    });

    return devices.map((d) => ({
      id: d.id,
      label: d.label,
      revokedAt: d.revokedAt?.toISOString() ?? null,
      revokedReason: d.revokedReason,
      lastSeenAt: d.lastSeenAt?.toISOString() ?? null,
      createdAt: d.createdAt.toISOString(),
      scanCount: d._count.scans,
    }));
  }

  async revoke(
    id: string,
    reason: string,
    actorUserId: string,
    now = new Date(),
  ): Promise<void> {
    const trimmed = reason.trim();
    // The database enforces that a revocation carries a reason; this turns the constraint
    // violation into something a person reads.
    if (trimmed.length < 3) {
      throw AppError.validation('Say why the device is being revoked.');
    }

    // `revokedAt: null` in the WHERE, so revoking twice does not overwrite the first
    // reason — which is the one that describes what actually happened.
    const updated = await this.prisma.scannerDevice.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: now, revokedReason: trimmed },
    });

    if (updated.count === 0) {
      const exists = await this.prisma.scannerDevice.findUnique({ where: { id } });
      throw exists
        ? AppError.conflict('That device is already revoked.')
        : AppError.notFound('Scanner device');
    }

    await this.audit.record({
      action: 'scanner_device.revoke',
      entityType: 'scanner_device',
      entityId: id,
      actorUserId,
      reason: trimmed,
      afterState: { revokedAt: now.toISOString() },
    });
  }

  /**
   * The gate check. Returns null for unknown and for revoked alike.
   *
   * `lastSeenAt` is written on success only, and is not awaited by the caller's critical
   * path — it exists so a supervisor can tell a device that is working from one sitting in a
   * drawer, not to make an access decision.
   */
  async authenticate(
    token: string,
    now = new Date(),
  ): Promise<{ id: string; label: string } | null> {
    const device = await this.prisma.scannerDevice.findUnique({
      where: { tokenHash: hashDeviceToken(token) },
      select: { id: true, label: true, revokedAt: true },
    });

    if (!device || device.revokedAt !== null) return null;

    await this.prisma.scannerDevice.update({
      where: { id: device.id },
      data: { lastSeenAt: now },
    });

    return { id: device.id, label: device.label };
  }
}
