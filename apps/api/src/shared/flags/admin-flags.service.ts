import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { AuditService } from '@/shared/audit/audit.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';
import { FeatureFlagService, FLAGS } from './feature-flag.service';

/**
 * What each flag is for, and what has to be true before it goes on.
 *
 * Kept next to the code rather than in a wiki, because a precondition somebody has to go and
 * find is one they will not. The community line is the plan's own launch gate, quoted.
 */
const DESCRIBED: Record<string, { what: string; before: string | null }> = {
  [FLAGS.COMMUNITY]: {
    what: 'Supporters can read the community feed.',
    before:
      'The implementation plan: "do not launch without named moderators and a rota." The ' +
      'moderation queue, suspensions and blocked-word list exist so this decision can be ' +
      'defended — they do not make it.',
  },
  [FLAGS.COMMUNITY_POSTING]: {
    what: 'Supporters can post and comment.',
    before:
      'Reading should be open first. A read-only feed on a weekend with one moderator on ' +
      'the rota is what a careful launch looks like.',
  },
};

export interface FlagView {
  key: string;
  description: string | null;
  isEnabled: boolean;
  killSwitch: boolean;
  /** What the flag actually resolves to right now, kill switch included. */
  effective: boolean;
  updatedAt: string;
  /** The precondition, where there is one. Shown next to the switch, not in a wiki. */
  precondition: string | null;
  /** True for flags this codebase actually reads. The rest are rows nothing consults. */
  wired: boolean;
}

/**
 * Managing feature flags.
 *
 * Until this existed, switching the community on meant running SQL against production — the
 * kind of thing that ends up being done at eleven at night by whoever still has database
 * access, with no record of who or why. Every change here carries a reason and is audited.
 */
@Injectable()
export class AdminFlagsService {
  private readonly logger = new Logger(AdminFlagsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly cache: FeatureFlagService,
  ) {}

  async list(): Promise<FlagView[]> {
    const rows = await this.prisma.featureFlag.findMany({ orderBy: { key: 'asc' } });
    const known = new Set<string>(Object.values(FLAGS));

    // Flags this codebase reads but which have no row yet are listed as off rather than
    // omitted. A flag that is missing from the screen looks like one that does not exist,
    // and somebody would go and add a duplicate row by hand.
    const missing = [...known].filter((key) => !rows.some((r) => r.key === key));

    return [
      ...rows.map((r) => ({
        key: r.key,
        description: r.description,
        isEnabled: r.isEnabled,
        killSwitch: r.killSwitch,
        effective: r.isEnabled && !r.killSwitch,
        updatedAt: r.updatedAt.toISOString(),
        precondition: DESCRIBED[r.key]?.before ?? null,
        wired: known.has(r.key),
      })),
      ...missing.map((key) => ({
        key,
        description: DESCRIBED[key]?.what ?? null,
        isEnabled: false,
        killSwitch: false,
        effective: false,
        updatedAt: new Date(0).toISOString(),
        precondition: DESCRIBED[key]?.before ?? null,
        wired: true,
      })),
    ];
  }

  async setEnabled(
    key: string,
    isEnabled: boolean,
    reason: string,
    actorUserId: string,
  ): Promise<{ ok: true }> {
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      throw AppError.validation('Say why. Turning a flag is a launch decision.');
    }
    if (!Object.values(FLAGS).includes(key as never)) {
      // Refusing an unknown key rather than creating a row for it. A typo would otherwise
      // produce a flag nothing reads, sitting on the screen looking as if it did something.
      throw AppError.validation(`Nothing in the codebase reads a flag called "${key}".`);
    }

    const before = await this.prisma.featureFlag.findUnique({ where: { key } });

    // The change and its audit record commit together or not at all.
    //
    // The first version audited after the upsert, outside any transaction, with the flag
    // *key* as the entityId — and `audit_logs.entity_id` is a UUID column. Prisma refused
    // the audit row (P2023), the request answered 400… and the flag had already changed.
    // Found live: the community feed toggled 200 → 404 while both PATCHes reported
    // "That identifier is not valid" and the audit trail showed nothing. A launch switch
    // that flips while reporting failure, leaving no record, is three bugs in one response.
    await this.prisma.$transaction(async (tx) => {
      const row = await tx.featureFlag.upsert({
        where: { key },
        create: {
          id: uuidv7(),
          key,
          isEnabled,
          description: DESCRIBED[key]?.what ?? null,
          updatedBy: actorUserId,
        },
        update: { isEnabled, updatedBy: actorUserId },
      });

      await this.audit.record(
        {
          action: isEnabled ? 'feature_flag.enable' : 'feature_flag.disable',
          entityType: 'feature_flag',
          // The row's id, never the key: entity_id is a UUID column, and the key lives in
          // afterState where a human reads it.
          entityId: row.id,
          actorUserId,
          reason: trimmed,
          beforeState: { key, isEnabled: before?.isEnabled ?? false },
          afterState: { key, isEnabled },
        },
        tx,
      );
    });

    // Invalidated only after the commit. Clearing the cache inside the transaction would let
    // a concurrent read repopulate it with the old row before the commit landed.
    this.cache.invalidate(key);

    this.logger.warn({ key, isEnabled, actorUserId }, 'Feature flag changed');
    return { ok: true };
  }

  async setKillSwitch(
    key: string,
    killSwitch: boolean,
    reason: string,
    actorUserId: string,
    note?: string,
  ): Promise<{ ok: true }> {
    const trimmed = reason.trim();
    if (trimmed.length < 3) throw AppError.validation('Say why.');

    const flag = await this.prisma.featureFlag.findUnique({ where: { key } });
    if (!flag) throw AppError.notFound('Feature flag');

    await this.prisma.$transaction(async (tx) => {
      await tx.featureFlag.update({
        where: { key },
        data: { killSwitch, updatedBy: actorUserId },
      });
      await this.audit.record(
        {
          action: killSwitch ? 'feature_flag.kill' : 'feature_flag.unkill',
          entityType: 'feature_flag',
          entityId: flag.id,
          actorUserId,
          reason: trimmed,
          afterState: { key, killSwitch, ...(note ? { note } : {}) },
        },
        tx,
      );
    });
    this.cache.invalidate(key);

    this.logger.error({ key, killSwitch, actorUserId }, 'Feature flag kill switch');
    return { ok: true };
  }
}
