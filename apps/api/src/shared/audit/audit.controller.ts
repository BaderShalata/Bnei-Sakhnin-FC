import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';

import { PrismaService } from '@/shared/database/prisma.service';
import { RequirePermissions } from '@/shared/authz/authz.decorators';
import { PERMISSIONS } from '@/shared/authz/permissions';

// A class rather than an interface so the shape reaches openapi.json, from which the
// admin's types are generated — the interface version was true but invisible.
export class AuditLogView {
  @ApiProperty() id!: string;
  @ApiProperty() createdAt!: string;
  @ApiProperty() action!: string;
  @ApiProperty() entityType!: string;

  @ApiProperty({ nullable: true, type: String })
  entityId!: string | null;

  @ApiProperty({ nullable: true, type: String })
  reason!: string | null;

  /** The actor's email, or null when the schedule acted rather than a person. */
  @ApiProperty({ nullable: true, type: String })
  actor!: string | null;

  @ApiProperty({ nullable: true, type: Object })
  beforeState!: unknown;

  @ApiProperty({ nullable: true, type: Object })
  afterState!: unknown;
}

export class AuditPageDto {
  @ApiProperty({ type: [AuditLogView] })
  items!: AuditLogView[];

  @ApiProperty({ nullable: true, type: String })
  nextCursor!: string | null;
}

/**
 * Reading the audit log.
 *
 * Behind its own permission, because an audit trail records who did what and reading it is
 * itself a privileged act — the log of a disciplinary decision or a refund names people.
 *
 * Read-only by construction as well as by intent: the table rejects UPDATE and DELETE at
 * the database level, and there is no write route here at all. `AuditService` is the only
 * thing that appends, and it is internal.
 */
@ApiTags('admin/audit')
@Controller({ path: 'admin/audit', version: '1' })
export class AuditController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.AUDIT_READ)
  @ApiOperation({
    summary: 'Recent audit entries, newest first',
    description:
      'Cursor-paginated. Filterable by action, entity type and entity id — the three ' +
      'columns the table is indexed on, so a filter cannot turn into a sequential scan.',
  })
  @ApiOkResponse({ type: AuditPageDto })
  async list(
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
    @Query('action') action?: string,
    @Query('entityType') entityType?: string,
    @Query('entityId') entityId?: string,
  ): Promise<AuditPageDto> {
    const take = Math.min(Number(limit) || 50, 200);

    const rows = await this.prisma.auditLog.findMany({
      where: {
        ...(action ? { action } : {}),
        ...(entityType ? { entityType } : {}),
        ...(entityId ? { entityId } : {}),
      },
      // created_at first, because that is the column that actually means "when".
      //
      // The ids are UUIDv7 and *usually* sort by time, so ordering on id alone looked
      // equivalent — until the first screenshot of this page came back visibly out of
      // order. Seven rows had been written by `create-admin` with a v4 id, which sorts
      // randomly. Ordering an audit log on a property that every future writer has to
      // remember to preserve is the wrong dependency; `created_at` is a default the
      // database fills in.
      //
      // id remains as the tiebreaker, so two entries written in the same millisecond
      // still have a total order and cannot swap places between pages.
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: { actor: { select: { email: true } } },
    });

    const hasMore = rows.length > take;
    const page = hasMore ? rows.slice(0, take) : rows;

    return {
      items: page.map((row) => ({
        id: row.id,
        createdAt: row.createdAt.toISOString(),
        action: row.action,
        entityType: row.entityType,
        entityId: row.entityId,
        reason: row.reason,
        actor: row.actor?.email ?? null,
        beforeState: row.beforeState,
        afterState: row.afterState,
      })),
      nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
    };
  }

  @Get('actions')
  @RequirePermissions(PERMISSIONS.AUDIT_READ)
  @ApiOperation({
    summary: 'The distinct actions present in the log',
    description:
      'So the filter offers what is actually there rather than a hardcoded list that ' +
      'drifts from reality as new actions are recorded.',
  })
  @ApiOkResponse({ type: [String] })
  async actions(): Promise<string[]> {
    const rows = await this.prisma.auditLog.findMany({
      distinct: ['action'],
      select: { action: true },
      orderBy: { action: 'asc' },
    });
    return rows.map((r) => r.action);
  }
}
