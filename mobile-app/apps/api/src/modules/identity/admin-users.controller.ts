import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';

import {
  CurrentUser,
  RequirePermissions,
  type AuthenticatedUser,
} from '@/shared/authz/authz.decorators';
import { PERMISSIONS } from '@/shared/authz/permissions';
import { PrismaService } from '@/shared/database/prisma.service';
import { AuditService } from '@/shared/audit/audit.service';
import { AppError } from '@/shared/errors/error-codes';

export class AdminUserRowDto {
  @ApiProperty() id!: string;

  @ApiProperty({ nullable: true, type: String })
  email!: string | null;

  @ApiProperty({ nullable: true, type: String })
  displayName!: string | null;

  @ApiProperty() status!: string;
  @ApiProperty() emailVerified!: boolean;
  @ApiProperty() createdAt!: string;

  @ApiProperty({ nullable: true, type: String })
  lastLoginAt!: string | null;

  /** Sessions that could still be presented — not revoked and not expired. */
  @ApiProperty() activeSessions!: number;

  /** An unexpired, unlifted community suspension. */
  @ApiProperty() communitySuspended!: boolean;

  /** Locked out by failed sign-in attempts, right now. */
  @ApiProperty() lockedOut!: boolean;
}

/**
 * Read-only account lookup, for whoever answers support email.
 *
 * "Find the account, see what state it is in" — nothing here mutates. The write
 * operations that exist elsewhere (suspend from the community, revoke a scanner) each
 * carry their own permission and their own reason; this screen exists so the person
 * holding the support inbox can stop guessing.
 *
 * **Every search is audited.** Looking up who holds an account is a privileged read of
 * personal data, and "who searched for whom" is a question a data-protection request is
 * entitled to ask. The audit entry carries the query, not the results.
 */
@ApiTags('admin/users')
@Controller({ path: 'admin/users', version: '1' })
export class AdminUsersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @RequirePermissions(PERMISSIONS.USER_READ)
  @ApiOperation({
    summary: 'Find accounts by email',
    description:
      'Case-insensitive substring match, capped at 20 rows, newest first. Requires at ' +
      'least three characters — a one-letter search is a bulk export with extra steps.',
  })
  @ApiOkResponse({ type: [AdminUserRowDto] })
  async search(
    @Query('email') email: string | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AdminUserRowDto[]> {
    const query = (email ?? '').trim();
    if (query.length < 3) {
      throw AppError.validation('Search with at least three characters of the address.');
    }

    await this.audit.record({
      action: 'user.lookup',
      entityType: 'user_search',
      actorUserId: user.id,
      reason: query,
    });

    const now = new Date();
    const rows = await this.prisma.user.findMany({
      where: { email: { contains: query, mode: 'insensitive' } },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        email: true,
        status: true,
        emailVerifiedAt: true,
        createdAt: true,
        lastLoginAt: true,
        lockedUntil: true,
        profile: { select: { displayName: true } },
        _count: {
          select: {
            sessions: { where: { revokedAt: null, expiresAt: { gt: now } } },
          },
        },
        communitySuspensions: {
          where: { liftedAt: null, OR: [{ until: null }, { until: { gt: now } }] },
          select: { id: true },
          take: 1,
        },
      },
    });

    return rows.map((row) => ({
      id: row.id,
      email: row.email,
      displayName: row.profile?.displayName ?? null,
      status: row.status,
      emailVerified: row.emailVerifiedAt !== null,
      createdAt: row.createdAt.toISOString(),
      lastLoginAt: row.lastLoginAt?.toISOString() ?? null,
      activeSessions: row._count.sessions,
      communitySuspended: row.communitySuspensions.length > 0,
      lockedOut: row.lockedUntil !== null && row.lockedUntil > now,
    }));
  }
}
