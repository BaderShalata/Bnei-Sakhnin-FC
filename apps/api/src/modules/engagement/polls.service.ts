import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '@/shared/database/prisma.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';
import { resolveTranslation } from '@/modules/content/locale';

export interface PollOptionView {
  id: string;
  label: string;
  playerId: string | null;
  voteCount: number | null;
  votedByMe: boolean;
}

export interface PollView {
  id: string;
  type: string;
  question: string;
  description: string | null;
  matchId: string | null;
  multiSelect: boolean;
  maxSelections: number;
  opensAt: string;
  closesAt: string;
  /** Whether this supporter may still cast a vote, decided here rather than in the client. */
  open: boolean;
  hasVoted: boolean;
  /** Null until results may be shown — see `resultsVisible`. */
  totalVotes: number | null;
  options: PollOptionView[];
  locale: string;
  isFallbackLocale: boolean;
}

/**
 * Polls, including Man of the Match.
 *
 * Three rules carry the weight, and all three are enforced here rather than in the client:
 *
 * 1. **The clock decides, not the status.** An editor sets `status`, but a vote is accepted
 *    only inside `[opensAt, closesAt)`. Same ordering as scheduled articles: a poll left
 *    `open` past its closing time takes no votes, so a forgotten flag cannot extend voting
 *    on a man-of-the-match award.
 * 2. **Results stay hidden until voting closes** — or until this supporter has voted.
 *    Showing a running tally to someone who has not voted is how a poll becomes a
 *    popularity cascade rather than an opinion.
 * 3. **One vote per person**, enforced by a unique index rather than by a check-then-insert.
 *    A man-of-the-match poll gets its traffic in the seconds after the final whistle, which
 *    is exactly when two requests from one person arrive together.
 */
@Injectable()
export class PollsService {
  private readonly logger = new Logger(PollsService.name);

  constructor(private readonly prisma: PrismaService) {}

  private include = {
    translations: true,
    options: {
      orderBy: { sortOrder: 'asc' as const },
      include: { translations: true },
    },
  };

  /** Polls a supporter can see right now: open, or recently closed with results. */
  async list(locale: string, userId: string | null, now = new Date()): Promise<PollView[]> {
    const polls = await this.prisma.poll.findMany({
      where: {
        deletedAt: null,
        status: { in: ['open', 'closed'] },
        opensAt: { lte: now },
      },
      orderBy: { closesAt: 'desc' },
      take: 20,
      include: this.include,
    });

    const myVotes = await this.votesOf(
      userId,
      polls.map((p) => p.id),
    );
    return polls.map((poll) => this.toView(poll, locale, myVotes, now));
  }

  async byId(
    id: string,
    locale: string,
    userId: string | null,
    now = new Date(),
  ): Promise<PollView> {
    const poll = await this.prisma.poll.findFirst({
      where: { id, deletedAt: null, status: { in: ['open', 'closed'] } },
      include: this.include,
    });
    if (!poll) throw AppError.notFound('Poll');

    const myVotes = await this.votesOf(userId, [poll.id]);
    return this.toView(poll, locale, myVotes, now);
  }

  /**
   * Cast a vote.
   *
   * `optionIds` rather than a single id, because a multi-select poll is one decision the
   * supporter makes once — accepting them one at a time would let someone exceed
   * `maxSelections` by sending several requests, and would leave a half-cast vote if the
   * second request failed.
   */
  async vote(
    pollId: string,
    optionIds: string[],
    userId: string,
    locale: string,
    now = new Date(),
  ): Promise<PollView> {
    const poll = await this.prisma.poll.findFirst({
      where: { id: pollId, deletedAt: null },
      include: this.include,
    });
    if (!poll) throw AppError.notFound('Poll');

    // Read here rather than carried in the token. Putting it in the JWT would mean a
    // supporter who verifies mid-session stays blocked until their token expires, for a
    // claim that changes exactly once in an account's life.
    const voter = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { emailVerifiedAt: true },
    });
    if (poll.verifiedOnly && !voter?.emailVerifiedAt) {
      throw AppError.forbidden(
        'Confirm your email address before voting. Check your inbox for the link.',
      );
    }

    if (poll.status !== 'open' || poll.opensAt > now) {
      throw AppError.validation('This poll is not open for voting.');
    }
    // The closing time is what actually ends voting. Stated separately from the line above
    // so the supporter is told which of the two applies — "not open yet" and "closed" are
    // different things to be told at the final whistle.
    if (poll.closesAt <= now) {
      throw AppError.validation('Voting has closed for this poll.');
    }

    const unique = [...new Set(optionIds)];
    if (unique.length === 0) {
      throw AppError.validation('Choose an option.');
    }
    const allowed = poll.multiSelect ? poll.maxSelections : 1;
    if (unique.length > allowed) {
      throw AppError.validation(
        allowed === 1
          ? 'This poll allows one choice.'
          : `This poll allows up to ${allowed} choices.`,
      );
    }

    const valid = new Set(poll.options.map((o) => o.id));
    const foreign = unique.filter((id) => !valid.has(id));
    if (foreign.length > 0) {
      // Deliberately not echoing the id back. It came from the caller and reflecting it is
      // how a message becomes an injection surface for whatever renders it.
      throw AppError.validation('That option does not belong to this poll.');
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        // Slots continue from what this supporter has already used, so a second request
        // cannot start again at zero and quietly add another vote. Two concurrent first
        // votes both compute slot 0 and one loses on the unique index below — which is the
        // point: counting and then inserting is a race, claiming a slot is not.
        const used = await tx.pollVote.count({ where: { pollId, userId } });
        if (used + unique.length > allowed) {
          throw AppError.conflict(
            allowed === 1
              ? 'You have already voted in this poll.'
              : `You have already used ${used} of ${allowed} choices in this poll.`,
          );
        }

        await tx.pollVote.createMany({
          data: unique.map((optionId, index) => ({
            id: uuidv7(),
            pollId,
            optionId,
            userId,
            selectionSlot: used + index,
          })),
        });
        // The counter is denormalised for rendering; poll_votes stays the source of truth.
        // Incremented in the same transaction so it cannot drift from a vote that committed.
        await tx.pollOption.updateMany({
          where: { id: { in: unique } },
          data: { voteCount: { increment: 1 } },
        });
      });
    } catch (error) {
      // P2002 is the unique index doing the work the service cannot: two requests from the
      // same supporter arriving together both pass the checks above, and one of them loses
      // here. That is the correct outcome, and it is a conflict rather than a server error.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw AppError.conflict('You have already voted in this poll.');
      }
      throw error;
    }

    return this.byId(pollId, locale, userId, now);
  }

  private async votesOf(userId: string | null, pollIds: string[]): Promise<Set<string>> {
    if (!userId || pollIds.length === 0) return new Set();
    const rows = await this.prisma.pollVote.findMany({
      where: { userId, pollId: { in: pollIds } },
      select: { optionId: true },
    });
    return new Set(rows.map((r) => r.optionId));
  }

  /**
   * Whether this supporter may see the tally.
   *
   * Closed polls are public; an open poll shows its numbers only to someone who has already
   * voted. Otherwise the first few hundred votes decide the rest, which is a different
   * measurement from the one the poll was asking for.
   */
  private resultsVisible(closed: boolean, hasVoted: boolean): boolean {
    return closed || hasVoted;
  }

  private toView(
    poll: Prisma.PollGetPayload<{
      include: {
        translations: true;
        options: { include: { translations: true } };
      };
    }>,
    locale: string,
    myVotes: Set<string>,
    now: Date,
  ): PollView {
    const resolved = resolveTranslation(poll.translations, locale);
    if (!resolved) {
      // A poll with no translation in any language should never have been publishable.
      this.logger.error({ pollId: poll.id }, 'Poll has no translations');
      throw AppError.notFound('Poll');
    }

    const open = poll.status === 'open' && poll.opensAt <= now && poll.closesAt > now;
    const hasVoted = poll.options.some((o) => myVotes.has(o.id));
    const showResults = this.resultsVisible(!open, hasVoted);

    return {
      id: poll.id,
      type: poll.type,
      question: resolved.translation.question,
      description: resolved.translation.description,
      matchId: poll.matchId,
      multiSelect: poll.multiSelect,
      maxSelections: poll.maxSelections,
      opensAt: poll.opensAt.toISOString(),
      closesAt: poll.closesAt.toISOString(),
      open,
      hasVoted,
      totalVotes: showResults ? poll.options.reduce((sum, o) => sum + o.voteCount, 0) : null,
      options: poll.options.map((option) => {
        const label = resolveTranslation(option.translations, locale);
        return {
          id: option.id,
          label: label?.translation.label ?? '',
          playerId: option.playerId,
          // Null rather than 0 when hidden. Zero is a number a client would render as a
          // result bar, and "no votes yet" is not what is being said.
          voteCount: showResults ? option.voteCount : null,
          votedByMe: myVotes.has(option.id),
        };
      }),
      locale: resolved.servedLocale,
      isFallbackLocale: resolved.isFallback,
    };
  }
}
