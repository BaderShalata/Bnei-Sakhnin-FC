import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { AuditService } from '@/shared/audit/audit.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';

@Injectable()
export class AdminPollsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list() {
    const polls = await this.prisma.poll.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        translations: { where: { locale: 'ar' } },
        options: { select: { voteCount: true } },
        _count: { select: { votes: true } },
      },
    });

    return polls.map((poll) => ({
      id: poll.id,
      type: poll.type,
      status: poll.status,
      question: poll.translations[0]?.question ?? '(untranslated)',
      opensAt: poll.opensAt.toISOString(),
      closesAt: poll.closesAt.toISOString(),
      // What the supporter-facing API would say right now, so the admin list and the app
      // cannot disagree about whether a poll is live.
      open: poll.status === 'open' && poll.opensAt <= new Date() && poll.closesAt > new Date(),
      totalVotes: poll._count.votes,
      optionCount: poll.options.length,
    }));
  }

  /**
   * A Man of the Match poll, with the options filled in from who actually played.
   *
   * Falls back to the active squad when no lineup was recorded — a media officer should not
   * be blocked from opening a poll because the lineup has not been entered yet.
   */
  async createMotm(
    input: {
      matchId: string;
      questionAr: string;
      questionHe?: string;
      questionEn?: string;
      hoursOpen: number;
    },
    actorUserId: string,
  ) {
    if (input.hoursOpen < 1 || input.hoursOpen > 720) {
      throw AppError.validation('A poll must stay open between 1 hour and 30 days.');
    }

    const match = await this.prisma.match.findUnique({
      where: { id: input.matchId },
      select: { id: true, homeTeamId: true },
    });
    if (!match) throw AppError.notFound('Match');

    const lineup = await this.prisma.matchLineupEntry.findMany({
      // playerId is nullable — a lineup row can name someone who is not on the books — so
      // the nulls are filtered rather than passed to an `in` that would reject them.
      where: { matchId: match.id, teamId: match.homeTeamId, playerId: { not: null } },
      select: { playerId: true },
    });

    const playerIds =
      lineup.length > 0
        ? lineup.map((l) => l.playerId).filter((id): id is string => id !== null)
        : (
            await this.prisma.player.findMany({
              where: { isActive: true },
              orderBy: { squadNumber: 'asc' },
              take: 16,
              select: { id: true },
            })
          ).map((p) => p.id);

    if (playerIds.length === 0) {
      throw AppError.validation('There are no players to put in this poll.');
    }

    const players = await this.prisma.player.findMany({
      where: { id: { in: playerIds } },
      select: {
        id: true,
        translations: { select: { locale: true, fullName: true } },
      },
    });

    const pollId = uuidv7();
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.poll.create({
        data: {
          id: pollId,
          type: 'motm',
          status: 'open',
          matchId: match.id,
          opensAt: now,
          closesAt: new Date(now.getTime() + input.hoursOpen * 3_600_000),
          translations: {
            create: [
              { id: uuidv7(), locale: 'ar', question: input.questionAr },
              ...(input.questionHe
                ? [{ id: uuidv7(), locale: 'he', question: input.questionHe }]
                : []),
              ...(input.questionEn
                ? [{ id: uuidv7(), locale: 'en', question: input.questionEn }]
                : []),
            ],
          },
          options: {
            create: players.map((player, index) => ({
              id: uuidv7(),
              playerId: player.id,
              sortOrder: index,
              translations: {
                create: player.translations.map((t) => ({
                  id: uuidv7(),
                  locale: t.locale,
                  label: t.fullName,
                })),
              },
            })),
          },
        },
      });

      await this.audit.record(
        {
          action: 'poll.created',
          entityType: 'poll',
          entityId: pollId,
          actorUserId,
          afterState: { type: 'motm', matchId: match.id, options: players.length },
        },
        tx,
      );
    });

    return { id: pollId, options: players.length };
  }

  async setStatus(id: string, status: 'draft' | 'open' | 'closed', actorUserId: string) {
    const poll = await this.prisma.poll.findUnique({
      where: { id },
      select: { status: true },
    });
    if (!poll) throw AppError.notFound('Poll');

    await this.prisma.$transaction(async (tx) => {
      await tx.poll.update({ where: { id }, data: { status } });
      await this.audit.record(
        {
          action: 'poll.status_changed',
          entityType: 'poll',
          entityId: id,
          actorUserId,
          beforeState: { status: poll.status },
          afterState: { status },
        },
        tx,
      );
    });

    return { id, status };
  }
}
