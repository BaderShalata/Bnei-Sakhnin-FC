import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomInt } from 'node:crypto';

import { PrismaService } from '@/shared/database/prisma.service';
import { AuditService } from '@/shared/audit/audit.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';
import { resolveTranslation } from '../content/locale';
import {
  formatCardNumber,
  formatMultiplier,
  NO_MEMBERSHIP,
  type TierBenefits,
} from './benefits';

export interface TierView {
  id: string;
  key: string;
  name: string;
  description: string | null;
  priceMinor: number;
  currency: string;
  durationDays: number;
  benefits: {
    loyaltyMultiplier: string;
    shopDiscountPercent: number;
    ticketPriorityHours: number;
    seasonTicket: boolean;
  };
}

export interface MembershipCard {
  cardNumber: string;
  tierKey: string;
  tierName: string;
  status: string;
  startsAt: string;
  endsAt: string;
  daysRemaining: number;
  expiringSoon: boolean;
  benefits: TierBenefits;
}

/**
 * Membership.
 *
 * The benefits live in three other modules — loyalty, the shop checkout, and ticket holds —
 * and this service is what those ask. `benefitsFor` returning a neutral object rather than
 * null is deliberate: every caller then has one code path, and "no membership" cannot be the
 * branch somebody forgets to write.
 */
@Injectable()
export class MembershipService {
  private readonly logger = new Logger(MembershipService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async tiers(locale: string): Promise<TierView[]> {
    const tiers = await this.prisma.membershipTier.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      include: { translations: true },
    });

    return tiers.map((t) => {
      const resolved = resolveTranslation(t.translations, locale);
      return {
        id: t.id,
        key: t.key,
        name: resolved?.translation.name ?? t.key,
        description: resolved?.translation.description ?? null,
        priceMinor: t.priceMinor,
        currency: t.currency,
        durationDays: t.durationDays,
        benefits: {
          // Rendered here rather than in three clients: "×1.5" is the same fact in every
          // language and does not want translating.
          //
          // The decimal count is derived rather than fixed at one, because a ×1.25 tier
          // rendered to one place reads as "×1.3" — a benefit misstated to the supporter
          // paying for it, and misstated in the club's favour, which is the worse direction.
          loyaltyMultiplier: formatMultiplier(t.loyaltyMultiplierBps),
          shopDiscountPercent: t.shopDiscountPercent,
          ticketPriorityHours: t.ticketPriorityHours,
          seasonTicket: t.allowsSeasonTicket,
        },
      };
    });
  }

  /**
   * What this supporter is entitled to, right now.
   *
   * Checked against the clock rather than against the status column, the same ordering as
   * everything else in this codebase: a membership left `active` past its end date grants
   * nothing, and a sweeper that has not run yet must not hand out a discount.
   */
  async benefitsFor(userId: string | null, now = new Date()): Promise<TierBenefits> {
    if (!userId) return NO_MEMBERSHIP;

    const membership = await this.prisma.membership.findFirst({
      where: { userId, status: 'active', startsAt: { lte: now }, endsAt: { gt: now } },
      select: { tier: true },
    });
    if (!membership) return NO_MEMBERSHIP;

    return {
      loyaltyMultiplierBps: membership.tier.loyaltyMultiplierBps,
      shopDiscountPercent: membership.tier.shopDiscountPercent,
      ticketPriorityHours: membership.tier.ticketPriorityHours,
      allowsSeasonTicket: membership.tier.allowsSeasonTicket,
    };
  }

  /** The card a supporter shows. Null when they are not a member — not an error. */
  async card(
    userId: string,
    locale: string,
    now = new Date(),
  ): Promise<MembershipCard | null> {
    const membership = await this.prisma.membership.findFirst({
      where: { userId, status: 'active' },
      include: { tier: { include: { translations: true } } },
    });
    if (!membership) return null;

    const daysRemaining = Math.max(
      0,
      Math.ceil((membership.endsAt.getTime() - now.getTime()) / 86_400_000),
    );

    return {
      cardNumber: membership.cardNumber,
      tierKey: membership.tier.key,
      tierName:
        resolveTranslation(membership.tier.translations, locale)?.translation.name ??
        membership.tier.key,
      status: membership.endsAt <= now ? 'expired' : membership.status,
      startsAt: membership.startsAt.toISOString(),
      endsAt: membership.endsAt.toISOString(),
      daysRemaining,
      // Surfaced on the card itself rather than only in an email, because the email is the
      // thing most likely to have been filtered.
      expiringSoon: daysRemaining > 0 && daysRemaining <= 30,
      benefits: {
        loyaltyMultiplierBps: membership.tier.loyaltyMultiplierBps,
        shopDiscountPercent: membership.tier.shopDiscountPercent,
        ticketPriorityHours: membership.tier.ticketPriorityHours,
        allowsSeasonTicket: membership.tier.allowsSeasonTicket,
      },
    };
  }

  /**
   * Grant a membership once its order has been paid.
   *
   * Called from the payment webhook, not from checkout — the same rule as tickets and stock:
   * a client's redirect proves nothing, and the signed webhook is what actually sells.
   *
   * Renewing an existing membership extends it from its current end date rather than from
   * today, so somebody who renews a fortnight early does not lose the fortnight.
   */
  async grant(
    userId: string,
    tierId: string,
    orderId: string,
    now = new Date(),
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<{ id: string; cardNumber: string }> {
    const tier = await tx.membershipTier.findUnique({ where: { id: tierId } });
    if (!tier) throw AppError.notFound('Membership tier');

    const existing = await tx.membership.findFirst({
      where: { userId, status: 'active' },
    });

    const duration = tier.durationDays * 86_400_000;

    if (existing) {
      // Extend from whichever is later: a lapsed membership starts again from today, an
      // early renewal keeps the time already paid for.
      const from = existing.endsAt > now ? existing.endsAt : now;
      const extended = await tx.membership.update({
        where: { id: existing.id },
        data: {
          tierId,
          endsAt: new Date(from.getTime() + duration),
          orderId,
          // Cleared, so the reminder for the *new* period will be sent when it is due.
          renewalRemindedAt: null,
        },
      });
      return { id: extended.id, cardNumber: extended.cardNumber };
    }

    const id = uuidv7();
    const cardNumber = await this.freshCardNumber(tx);

    await tx.membership.create({
      data: {
        id,
        userId,
        tierId,
        cardNumber,
        startsAt: now,
        endsAt: new Date(now.getTime() + duration),
        orderId,
      },
    });

    return { id, cardNumber };
  }

  /**
   * A card number nobody can guess.
   *
   * Random rather than sequential: a counter tells the holder how many members the club has
   * and lets them read out somebody else's. Retried on collision rather than assumed unique —
   * twelve random digits collide rarely, and "rarely" is not "never".
   */
  private async freshCardNumber(tx: Prisma.TransactionClient): Promise<string> {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const digits = String(randomInt(0, 1_000_000_000_000)).padStart(12, '0');
      const cardNumber = formatCardNumber(digits);
      const clash = await tx.membership.findUnique({ where: { cardNumber } });
      if (!clash) return cardNumber;
    }
    // Five collisions in a row out of a trillion is not bad luck, it is a broken random
    // source, and issuing a duplicate card number would be worse than failing here.
    throw AppError.conflict('Could not allocate a membership number. Please try again.');
  }

  /**
   * Expire memberships whose time has run out.
   *
   * Idempotent and bounded, like every other relay here. It does not decide entitlement —
   * `benefitsFor` already checks the clock — it keeps the status column honest so the admin
   * screens and the renewal reminder read the truth.
   */
  async expireLapsed(now = new Date(), limit = 200): Promise<number> {
    const lapsed = await this.prisma.membership.findMany({
      where: { status: 'active', endsAt: { lte: now } },
      select: { id: true },
      take: limit,
    });
    if (lapsed.length === 0) return 0;

    const updated = await this.prisma.membership.updateMany({
      where: { id: { in: lapsed.map((m) => m.id) }, status: 'active' },
      data: { status: 'expired' },
    });

    this.logger.log({ count: updated.count }, 'Memberships expired');
    return updated.count;
  }

  async cancel(
    membershipId: string,
    actorUserId: string,
    reason: string,
    now = new Date(),
  ): Promise<void> {
    const cancelled = await this.prisma.membership.updateMany({
      where: { id: membershipId, status: 'active' },
      data: { status: 'cancelled', cancelledAt: now },
    });
    if (cancelled.count === 0) throw AppError.conflict('That membership is not active.');

    await this.audit.record({
      action: 'membership.cancel',
      entityType: 'membership',
      entityId: membershipId,
      actorUserId,
      reason,
    });
  }
}
