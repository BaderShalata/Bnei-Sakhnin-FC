import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import { PrismaService } from '@/shared/database/prisma.service';
import { uuidv7 } from '@/shared/database/uuid';

export interface AuditEntry {
  action: string;
  entityType: string;
  entityId?: string;
  actorUserId?: string;
  actorIp?: string;
  beforeState?: Prisma.InputJsonValue;
  afterState?: Prisma.InputJsonValue;
  reason?: string;
  requestId?: string;
}

/**
 * Append-only audit log.
 *
 * Every administrative and financial action is recorded here (docs/ARCHITECTURE.md §8.5).
 * The table rejects UPDATE and DELETE at the database level, so this service can only ever
 * add.
 *
 * `record` accepts a transaction client, because an audit entry generally belongs inside
 * the same transaction as the change it describes — otherwise a rollback leaves a log of
 * something that never happened.
 */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(
    entry: AuditEntry,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const client = tx ?? this.prisma;
    await client.auditLog.create({
      data: {
        id: uuidv7(),
        action: entry.action,
        entityType: entry.entityType,
        ...(entry.entityId ? { entityId: entry.entityId } : {}),
        ...(entry.actorUserId ? { actorUserId: entry.actorUserId } : {}),
        ...(entry.actorIp ? { actorIp: entry.actorIp } : {}),
        ...(entry.beforeState !== undefined ? { beforeState: entry.beforeState } : {}),
        ...(entry.afterState !== undefined ? { afterState: entry.afterState } : {}),
        ...(entry.reason ? { reason: entry.reason } : {}),
        ...(entry.requestId ? { requestId: entry.requestId } : {}),
      },
    });
  }
}
