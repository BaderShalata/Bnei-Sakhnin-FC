import { Injectable, Logger } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';

import { PrismaService } from '@/shared/database/prisma.service';
import { AuditService } from '@/shared/audit/audit.service';
import { AppError } from '@/shared/errors/error-codes';
import { TicketTokenService } from './ticket-token';

export type ScanResultCode =
  'admitted' | 'already_used' | 'invalid' | 'wrong_match' | 'refunded' | 'manual_override';

export type ScanOutcome =
  | { result: 'admitted'; ticketId: string; typeKey: string }
  | { result: 'already_used'; usedAt: string; gate: string | null }
  | { result: 'invalid' }
  | { result: 'wrong_match' }
  /** The order was refunded. A different conversation from "already used". */
  | { result: 'refunded' }
  | { result: 'manual_override'; reason: string };

export interface Operator {
  id: string;
  gate?: string;
  deviceId?: string;
}

export interface OfflineScan {
  /** The scanner's own id for this scan. Unique, and what makes a retried batch land once. */
  clientScanId: string;
  token: string;
  scannedAt: Date;
  gate?: string;
}

export interface ReconciledScan {
  clientScanId: string;
  result: ScanResultCode;
  /** Set when the server disagreed with the gate: the device admitted, somebody else was first. */
  conflict?: { firstUsedAt: string; firstGate: string | null };
}

/**
 * The nonce hash a manifest carries, and what a scanner compares against.
 *
 * Truncated to 32 hex characters — 128 bits. Full SHA-256 doubles the size of a manifest a
 * phone downloads over stadium wifi for no gain: the input is already a random nonce, so
 * there is nothing to brute-force back out of it either way.
 */
export const manifestHash = (nonce: string): string =>
  createHash('sha256').update(nonce).digest('hex').slice(0, 32);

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
    operator: Operator,
    now = new Date(),
  ): Promise<ScanOutcome> {
    await this.requireMatch(matchId);
    const applied = await this.apply(token, matchId, operator, now, {
      clientScanId: randomUUID(),
      offline: false,
      at: now,
    });
    return applied.outcome;
  }

  /**
   * Reconcile a batch of scans a gate made with no network.
   *
   * Applied in `scannedAt` order, not arrival order: when the same ticket was admitted at
   * two gates offline, the one that actually happened first is the one that should read as
   * the admission, and the other becomes a duplicate the club can go and look at. Arrival
   * order would make that depend on which steward found signal first, which is noise.
   *
   * Every scan is applied on its own rather than in one transaction. A batch of forty where
   * the ninth is malformed must not discard the other thirty-nine — the device has already
   * let those people in, and refusing to record it does not un-let them.
   */
  async reconcile(
    matchId: string,
    scans: OfflineScan[],
    operator: Operator,
    now = new Date(),
  ): Promise<ReconciledScan[]> {
    await this.requireMatch(matchId);
    const ordered = [...scans].sort((a, b) => a.scannedAt.getTime() - b.scannedAt.getTime());

    const results: ReconciledScan[] = [];
    for (const scan of ordered) {
      // A scan already recorded — the device retried a batch it had in fact delivered —
      // returns what was decided the first time rather than being applied again.
      const existing = await this.prisma.ticketScan.findUnique({
        where: { clientScanId: scan.clientScanId },
        select: { result: true },
      });
      if (existing) {
        results.push({ clientScanId: scan.clientScanId, result: existing.result });
        continue;
      }

      const applied = await this.apply(
        scan.token,
        matchId,
        { ...operator, ...(scan.gate ? { gate: scan.gate } : {}) },
        now,
        { clientScanId: scan.clientScanId, offline: true, at: scan.scannedAt },
      );

      const entry: ReconciledScan = { clientScanId: scan.clientScanId, result: applied.code };
      // The device let somebody in and the server says somebody else was first. This is the
      // report the whole offline path exists to produce — not an error to swallow.
      if (applied.outcome.result === 'already_used') {
        entry.conflict = {
          firstUsedAt: applied.outcome.usedAt,
          firstGate: applied.outcome.gate,
        };
      }
      results.push(entry);
    }

    return results;
  }

  /**
   * The match a scanner says it is working. Checked once per request, not per scan.
   *
   * A gate configured for a fixture that does not exist is a misconfigured device, not a
   * scan outcome, and it must be loud rather than being logged as `wrong_match` for every
   * supporter in the queue. It is also the shape the record demands: `ticket_scans.match_id`
   * is a real foreign key, because a scan attributed to no fixture is a row that never
   * appears in the report anyone reads.
   */
  private async requireMatch(matchId: string): Promise<void> {
    const match = await this.prisma.match.findUnique({
      where: { id: matchId },
      select: { id: true },
    });
    if (!match) throw AppError.notFound('Match');
  }

  /** One scan, online or reconciled. The single place a ticket is marked used. */
  private async apply(
    token: string,
    matchId: string,
    operator: Operator,
    now: Date,
    meta: { clientScanId: string; offline: boolean; at: Date },
  ): Promise<{ outcome: ScanOutcome; code: ScanResultCode }> {
    // Verified against the moment of the scan, not the moment of the upload. A token that
    // was valid at the turnstile and expired during a two-hour network outage was a valid
    // ticket when it was presented, and the supporter is already inside.
    const claims = this.tokens.verify(token, meta.at);
    if (!claims) {
      await this.record(null, 'invalid', matchId, operator, meta);
      return { outcome: { result: 'invalid' }, code: 'invalid' };
    }

    // A token for another fixture is a separate answer from a forgery: it is usually a
    // supporter at the wrong gate on the wrong night, and telling them so is the useful
    // thing to do.
    if (claims.m !== matchId) {
      await this.record(null, 'wrong_match', matchId, operator, meta);
      return { outcome: { result: 'wrong_match' }, code: 'wrong_match' };
    }

    // One statement. `status: 'issued'` in the WHERE is the whole concurrency story — the
    // second scanner's update matches zero rows rather than overwriting the first's.
    const claimed = await this.prisma.ticket.updateMany({
      where: { tokenNonce: claims.n, status: 'issued' },
      data: {
        status: 'used',
        usedAt: meta.at,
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
      await this.record(null, 'invalid', matchId, operator, meta);
      return { outcome: { result: 'invalid' }, code: 'invalid' };
    }

    // A refunded ticket is refused, and refused *as refunded*.
    //
    // Checked before the already-used branch, because a voided ticket also fails the claiming
    // update and would otherwise land there — telling a steward "already used" about somebody
    // who has never been through a turnstile. Two different problems with two different next
    // actions: one is a conversation at the gate, the other is the ticket office.
    if (ticket.status === 'void') {
      await this.record(ticket.id, 'refunded', matchId, operator, meta);
      return { outcome: { result: 'refunded' }, code: 'refunded' };
    }

    if (claimed.count === 0) {
      await this.record(ticket.id, 'already_used', matchId, operator, meta);
      return {
        outcome: {
          result: 'already_used',
          usedAt: ticket.usedAt?.toISOString() ?? now.toISOString(),
          gate: ticket.usedGate,
        },
        code: 'already_used',
      };
    }

    await this.record(ticket.id, 'admitted', matchId, operator, meta);
    return {
      outcome: { result: 'admitted', ticketId: ticket.id, typeKey: ticket.ticketType.key },
      code: 'admitted',
    };
  }

  /** Every scan, including the refused ones — a gate with no record of refusals is a gate nobody can review. */
  private async record(
    ticketId: string | null,
    result: ScanResultCode,
    matchId: string,
    operator: Operator,
    meta: { clientScanId: string; offline: boolean; at: Date; overrideReason?: string },
  ): Promise<void> {
    await this.prisma.ticketScan.create({
      data: {
        id: randomUUID(),
        clientScanId: meta.clientScanId,
        ticketId,
        matchId,
        ...(operator.deviceId ? { deviceId: operator.deviceId } : {}),
        operatorUserId: operator.id,
        ...(operator.gate ? { gate: operator.gate } : {}),
        result,
        offline: meta.offline,
        scannedAt: meta.at,
        ...(meta.overrideReason ? { overrideReason: meta.overrideReason } : {}),
      },
    });

    await this.audit.record({
      action: `ticket.scan.${result}`,
      entityType: 'ticket',
      entityId: ticketId ?? '00000000-0000-0000-0000-000000000000',
      actorUserId: operator.id,
      ...(operator.gate ? { reason: `gate ${operator.gate}` } : {}),
      afterState: { result, at: meta.at.toISOString(), offline: meta.offline },
    });
  }

  /**
   * Let somebody in that the system refused.
   *
   * The escape hatch every gate needs and that every gate design forgets. A scanner that
   * cannot be overridden does not stop overrides happening — it moves them to a propped-open
   * door, which leaves no record at all. So the override exists, it is recorded as its own
   * outcome so it can be counted, and it requires a reason (enforced by a CHECK) and a
   * separate permission from ordinary scanning.
   *
   * It deliberately does **not** touch a ticket. An override is a statement that a person was
   * admitted, not a claim about which ticket they held — pretending otherwise would put a
   * fabricated admission on somebody's real ticket.
   */
  async manualOverride(
    matchId: string,
    reason: string,
    operator: Operator,
    now = new Date(),
  ): Promise<ScanOutcome> {
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      throw AppError.validation('Say why you are letting them in.');
    }
    await this.requireMatch(matchId);

    await this.record(null, 'manual_override', matchId, operator, {
      clientScanId: randomUUID(),
      offline: false,
      at: now,
      overrideReason: trimmed,
    });

    await this.audit.record({
      action: 'ticket.scan.manual_override',
      entityType: 'match',
      entityId: matchId,
      actorUserId: operator.id,
      reason: trimmed,
      ...(operator.gate ? { afterState: { gate: operator.gate } } : {}),
    });

    this.logger.warn(
      { matchId, gate: operator.gate, operator: operator.id },
      'Manual gate override',
    );

    return { result: 'manual_override', reason: trimmed };
  }

  /**
   * The manifest a scanner pre-downloads for a match.
   *
   * Stadium connectivity is unreliable and this is not optional — a gate that cannot open
   * because the network is down is worse than a gate that admits a duplicate.
   *
   * **Hashes, not nonces.** A manifest is a file sitting on a phone at a turnstile, and the
   * phone is the thing most likely to be lost. A hash answers the only question the scanner
   * has — "is this one of ours?" — while a stolen manifest yields nothing that can be turned
   * back into a working ticket. It costs one line, and the field used to be called `nonces`
   * and contain nonces, under a docstring that promised hashes.
   */
  async manifest(matchId: string, now = new Date()) {
    const tickets = await this.prisma.ticket.findMany({
      where: { ticketType: { matchId }, status: 'issued' },
      select: { tokenNonce: true },
    });

    return {
      matchId,
      issuedAt: now.toISOString(),
      publicKey: this.tokens.publicKey,
      hashes: tickets.map((t) => manifestHash(t.tokenNonce)),
    };
  }

  /** What a supervisor watches during a match: throughput and refusals, per gate. */
  async matchScanSummary(matchId: string) {
    const rows = await this.prisma.ticketScan.groupBy({
      by: ['gate', 'result'],
      where: { matchId },
      _count: { _all: true },
    });

    const issued = await this.prisma.ticket.count({ where: { ticketType: { matchId } } });
    const admitted = rows
      .filter((r) => r.result === 'admitted')
      .reduce((sum, r) => sum + r._count._all, 0);

    return {
      matchId,
      issued,
      admitted,
      byGate: rows.map((r) => ({ gate: r.gate, result: r.result, count: r._count._all })),
    };
  }
}
