import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

import { PrismaService } from '@/shared/database/prisma.service';
import { AuditService } from '@/shared/audit/audit.service';
import { AppError } from '@/shared/errors/error-codes';

export interface TicketTypeInput {
  matchId: string;
  key: string;
  nameAr: string;
  nameHe?: string;
  nameEn?: string;
  priceMinor: number;
  capacity: number;
  salesCloseAt: Date;
  maxPerUser: number;
}

export interface AdminTicketType {
  id: string;
  key: string;
  name: string;
  priceMinor: number;
  currency: string;
  capacity: number;
  held: number;
  sold: number;
  available: number;
  salesCloseAt: string;
  maxPerUser: number;
  onSale: boolean;
  revenueMinor: number;
}

/**
 * Putting tickets on sale.
 *
 * Until this existed the only way to open sales for a fixture was to run a seed script on
 * the server. That is not a thing a ticket manager can do, and it means the club could not
 * sell a ticket without a developer present — the same gap the admin polls page closed, with
 * more money attached.
 */
@Injectable()
export class AdminTicketingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listForMatch(matchId: string, now = new Date()): Promise<AdminTicketType[]> {
    const types = await this.prisma.ticketType.findMany({
      where: { matchId },
      orderBy: { priceMinor: 'asc' },
      include: { translations: true },
    });

    return types.map((t) => ({
      id: t.id,
      key: t.key,
      name:
        t.translations.find((x) => x.locale === 'ar')?.name ??
        t.translations[0]?.name ??
        t.key,
      priceMinor: t.priceMinor,
      currency: t.currency,
      capacity: t.capacity,
      held: t.held,
      sold: t.sold,
      available: t.capacity - t.held - t.sold,
      salesCloseAt: t.salesCloseAt.toISOString(),
      maxPerUser: t.maxPerUser,
      onSale: t.salesCloseAt > now && t.capacity - t.held - t.sold > 0,
      // Sold times price, which is the number a ticket manager is actually asked for. It is
      // deliberately computed from the current price and labelled as an estimate in the UI:
      // the authoritative figure is the sum of order items, which record what each buyer was
      // charged at the time.
      revenueMinor: t.sold * t.priceMinor,
    }));
  }

  async create(input: TicketTypeInput, actorUserId: string): Promise<{ id: string }> {
    if (input.priceMinor < 0) throw AppError.validation('A price cannot be negative.');
    if (input.capacity < 1) throw AppError.validation('Capacity must be at least one.');
    if (input.maxPerUser < 1)
      throw AppError.validation('The per-supporter limit must be at least one.');

    const match = await this.prisma.match.findUnique({
      where: { id: input.matchId },
      select: { id: true, kickoffAt: true },
    });
    if (!match) throw AppError.notFound('Match');

    // Sales closing after kick-off is almost always a typo, and the cost of the typo is
    // somebody buying a ticket for a match already being played. Rejected rather than
    // silently clamped: a ticket manager who genuinely wants late entry should say so by
    // setting a time, not have one chosen for them.
    if (input.salesCloseAt > match.kickoffAt) {
      throw AppError.validation('Sales cannot close after kick-off.');
    }

    const existing = await this.prisma.ticketType.findFirst({
      where: { matchId: input.matchId, key: input.key },
      select: { id: true },
    });
    if (existing) {
      throw AppError.conflict(`This match already has a "${input.key}" ticket.`);
    }

    const id = randomUUID();
    const translations = [
      { locale: 'ar', name: input.nameAr },
      ...(input.nameHe ? [{ locale: 'he', name: input.nameHe }] : []),
      ...(input.nameEn ? [{ locale: 'en', name: input.nameEn }] : []),
    ];

    await this.prisma.ticketType.create({
      data: {
        id,
        matchId: input.matchId,
        key: input.key,
        priceMinor: input.priceMinor,
        capacity: input.capacity,
        salesCloseAt: input.salesCloseAt,
        maxPerUser: input.maxPerUser,
        translations: {
          create: translations.map((t) => ({ id: randomUUID(), ...t })),
        },
      },
    });

    await this.audit.record({
      action: 'ticket_type.create',
      entityType: 'ticket_type',
      entityId: id,
      actorUserId,
      afterState: {
        matchId: input.matchId,
        key: input.key,
        priceMinor: input.priceMinor,
        capacity: input.capacity,
      },
    });

    return { id };
  }

  /**
   * Change what is on sale.
   *
   * Capacity is the one that can do damage. Lowering it below what is already held or sold
   * would break `held + sold <= capacity`, and the database refuses — but a constraint
   * violation surfaces as a 500 and tells a ticket manager nothing. This turns it into the
   * sentence they need, and does so *before* the write so the number in the message is the
   * one they are looking at.
   */
  async update(
    id: string,
    patch: Partial<
      Pick<TicketTypeInput, 'priceMinor' | 'capacity' | 'salesCloseAt' | 'maxPerUser'>
    >,
    actorUserId: string,
  ): Promise<void> {
    const type = await this.prisma.ticketType.findUnique({ where: { id } });
    if (!type) throw AppError.notFound('Ticket type');

    if (patch.capacity !== undefined) {
      const committed = type.held + type.sold;
      if (patch.capacity < committed) {
        throw AppError.conflict(
          `${committed} of these are already held or sold, so capacity cannot go below ${committed}.`,
        );
      }
    }
    if (patch.priceMinor !== undefined && patch.priceMinor < 0) {
      throw AppError.validation('A price cannot be negative.');
    }

    await this.prisma.ticketType.update({ where: { id }, data: patch });

    await this.audit.record({
      action: 'ticket_type.update',
      entityType: 'ticket_type',
      entityId: id,
      actorUserId,
      beforeState: {
        priceMinor: type.priceMinor,
        capacity: type.capacity,
        salesCloseAt: type.salesCloseAt.toISOString(),
        maxPerUser: type.maxPerUser,
      },
      afterState: {
        ...patch,
        ...(patch.salesCloseAt ? { salesCloseAt: patch.salesCloseAt.toISOString() } : {}),
      },
    });
  }

  /**
   * Stop selling, now.
   *
   * A separate operation from setting a date, because it is the one somebody reaches for
   * under pressure — a safety issue, a pitch inspection, a stand closed — and it should be
   * one button rather than a date picker set to the current minute.
   *
   * Existing holds are left alone deliberately. Somebody who is part-way through paying has
   * ten minutes of claim on a seat they were legitimately offered, and cancelling that from
   * under them takes their money's worth of certainty away to save ten minutes.
   */
  async closeSales(id: string, actorUserId: string, now = new Date()): Promise<void> {
    const type = await this.prisma.ticketType.findUnique({ where: { id } });
    if (!type) throw AppError.notFound('Ticket type');

    await this.prisma.ticketType.update({ where: { id }, data: { salesCloseAt: now } });

    await this.audit.record({
      action: 'ticket_type.close_sales',
      entityType: 'ticket_type',
      entityId: id,
      actorUserId,
      beforeState: { salesCloseAt: type.salesCloseAt.toISOString() },
      afterState: { salesCloseAt: now.toISOString() },
    });
  }
}
