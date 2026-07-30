import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { AuditService } from '@/shared/audit/audit.service';
import { TicketTokenService } from './ticket-token';

export type ScanOutcome =
  | { result: 'admitted'; ticketId: string; typeKey: string }
  | { result: 'already_used'; usedAt: string; gate: string | null }
  | { result: 'invalid' }
  | { result: 'wrong_match' };

/**
 * Stadium entry.
 *
 * The check and the mark happen in **one** statement, not a read followed by a write. Two
 * scanners presented with the same screenshot at two gates is exactly the case this exists
 * for, and a read-then-write lets both of them in.
 *
 * A duplicate returns when and where the ticket was first used, because "already used" with
 * no detail leaves a steward arguing with a supporter who may be telling the truth.
 */
@Injectable()
export class ScanService {
  private readonly logger = new Logger(ScanService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly tokens: TicketTokenService,
  ) {}

  async scan(
    token: string,
    matchId: string,
    operator: { id: string; gate?: string },
    now = new Date(),
  ): Promise<ScanOutcome> {
    const claims = this.tokens.verify(token, now);
    if (!claims) {
      await this.record(null, 'invalid', operator, now);
      return { result: 'invalid' };
    }

    // A token for another fixture is a separate answer from a forgery: it is usually a
    // supporter at the wrong gate on the wrong night, and telling them so is the useful
    // thing to do.
    if (claims.m !== matchId) {
      await this.record(null, 'wrong_match', operator, now);
      return { result: 'wrong_match' };
    }

    // One statement. `status: 'issued'` in the WHERE is the whole concurrency story — the
    // second scanner's update matches zero rows rather than overwriting the first's.
    const claimed = await this.prisma.ticket.updateMany({
      where: { tokenNonce: claims.n, status: 'issued' },
      data: {
        status: 'used',
        usedAt: now,
        usedByUserId: operator.id,
        ...(operator.gate ? { usedGate: operator.gate } : {}),
      },
    });

    const ticket = await this.prisma.ticket.findUnique({
      where: { tokenNonce: claims.n },
      include: { ticketType: { select: { key: true } } },
    });

    if (!ticket) {
      // Signed by us, for this match, and no such ticket. That is a key compromise or a
      // deleted ticket, and either is worth an error in the log rather than a shrug.
      this.logger.error({ nonce: claims.n }, 'Valid token for a ticket that does not exist');
      await this.record(null, 'invalid', operator, now);
      return { result: 'invalid' };
    }

    if (claimed.count === 0) {
      await this.record(ticket.id, 'already_used', operator, now);
      return {
        result: 'already_used',
        usedAt: ticket.usedAt?.toISOString() ?? now.toISOString(),
        gate: ticket.usedGate,
      };
    }

    await this.record(ticket.id, 'admitted', operator, now);
    return { result: 'admitted', ticketId: ticket.id, typeKey: ticket.ticketType.key };
  }

  /** Every scan, including the refused ones — a gate with no record of refusals is a gate nobody can review. */
  private async record(
    ticketId: string | null,
    result: string,
    operator: { id: string; gate?: string },
    now: Date,
  ): Promise<void> {
    await this.audit.record({
      action: `ticket.scan.${result}`,
      entityType: 'ticket',
      entityId: ticketId ?? '00000000-0000-0000-0000-000000000000',
      actorUserId: operator.id,
      ...(operator.gate ? { reason: `gate ${operator.gate}` } : {}),
      afterState: { result, at: now.toISOString() },
    });
  }

  /**
   * The manifest a scanner pre-downloads for a match.
   *
   * Stadium connectivity is unreliable and this is not optional — a gate that cannot open
   * because the network is down is worse than a gate that admits a duplicate. Hashes only:
   * a lost scanner reveals which tickets exist, not who holds them.
   */
  async manifest(matchId: string) {
    const tickets = await this.prisma.ticket.findMany({
      where: { ticketType: { matchId }, status: 'issued' },
      select: { tokenNonce: true },
    });
    return {
      matchId,
      issuedAt: new Date().toISOString(),
      publicKey: this.tokens.publicKey,
      nonces: tickets.map((t) => t.tokenNonce),
    };
  }
}
