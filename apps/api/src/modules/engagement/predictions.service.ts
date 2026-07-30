import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';
import { LoyaltyService } from './loyalty.service';
import { parseRules, parseScoreline, scorePrediction } from './prediction-scoring';

/**
 * Prediction rounds.
 *
 * Two rules matter and both are the same shape as the rest of this codebase:
 *
 * 1. **The deadline decides, not the status.** An answer after `deadlineAt` is refused even
 *    while the round still says `open`, so a forgotten flag cannot let someone predict a
 *    result they have already watched.
 * 2. **A round is scored under the rules it was attached to**, read from the snapshot on
 *    the round rather than from whatever is current. Editing next month's rules cannot
 *    rewrite what last month paid out — and the snapshot is marked immutable the moment it
 *    scores anything, enforced by a database trigger rather than by remembering.
 */
@Injectable()
export class PredictionsService {
  private readonly logger = new Logger(PredictionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly loyalty: LoyaltyService,
  ) {}

  /** Rounds a supporter can see, with their own answers filled in. */
  async list(userId: string | null, now = new Date()) {
    const rounds = await this.prisma.predictionRound.findMany({
      where: { status: { in: ['open', 'locked', 'scored'] }, opensAt: { lte: now } },
      orderBy: { deadlineAt: 'desc' },
      take: 10,
      include: {
        questions: {
          include: {
            match: {
              select: {
                id: true,
                kickoffAt: true,
                homeTeam: { select: { translations: true } },
                awayTeam: { select: { translations: true } },
              },
            },
            ...(userId
              ? { answers: { where: { userId } } }
              : { answers: { where: { userId: '00000000-0000-0000-0000-000000000000' } } }),
          },
        },
      },
    });

    return rounds.map((round) => ({
      id: round.id,
      label: round.label,
      status: round.status,
      deadlineAt: round.deadlineAt.toISOString(),
      // Computed here rather than left to the client, which would have to trust its own
      // clock — and a phone with the wrong time would offer a form the server refuses.
      open: round.status === 'open' && round.deadlineAt > now && round.opensAt <= now,
      questions: round.questions.map((q) => {
        const mine = q.answers[0];
        return {
          id: q.id,
          matchId: q.matchId,
          kickoffAt: q.match.kickoffAt.toISOString(),
          type: q.type,
          myAnswer: mine ? mine.answer : null,
          pointsAwarded: mine?.pointsAwarded ?? null,
          correctAnswer: q.resolvedAt ? q.correctAnswer : null,
        };
      }),
    }));
  }

  /**
   * Submit or change an answer.
   *
   * Before the deadline a supporter may change their mind, which is why this upserts rather
   * than insisting on one shot. After it, nothing moves.
   */
  async answer(
    questionId: string,
    raw: unknown,
    userId: string,
    now = new Date(),
  ): Promise<{ accepted: true }> {
    const question = await this.prisma.predictionQuestion.findUnique({
      where: { id: questionId },
      include: { round: true },
    });
    if (!question) throw AppError.notFound('Prediction');

    if (question.round.opensAt > now) {
      throw AppError.validation('This round is not open yet.');
    }
    if (question.round.deadlineAt <= now || question.round.status !== 'open') {
      // Deliberately the same message either way. "The deadline passed" and "an
      // administrator locked it early" are the same thing to a supporter, and the
      // difference is not theirs to act on.
      throw AppError.validation('The deadline for this round has passed.');
    }

    const answer = parseScoreline(raw);
    if (!answer) {
      throw AppError.validation('Enter a score for both teams.');
    }

    await this.prisma.predictionAnswer.upsert({
      where: { questionId_userId: { questionId, userId } },
      // Spread into a plain object: Prisma's Json input type does not accept a declared
      // interface, only a structural JSON value.
      create: { id: uuidv7(), questionId, userId, answer: { ...answer } },
      update: { answer: { ...answer } },
    });

    return { accepted: true };
  }

  /**
   * Score a round once its matches are settled.
   *
   * Idempotent per answer: the loyalty award carries the answer id as its idempotency key,
   * so running this twice pays out once. That matters because "run it again" is the obvious
   * response to a partial failure, and it must not be the expensive one.
   */
  async scoreRound(roundId: string): Promise<{ scored: number; pointsAwarded: number }> {
    const round = await this.prisma.predictionRound.findUnique({
      where: { id: roundId },
      include: { rules: true, questions: { include: { answers: true } } },
    });
    if (!round) throw AppError.notFound('Prediction round');

    // The rules the round was attached to, not the current ones. This single line is the
    // acceptance criterion.
    const rules = parseRules(round.rules.rules);

    let scored = 0;
    let pointsAwarded = 0;

    for (const question of round.questions) {
      const correct = parseScoreline(question.correctAnswer);
      if (!correct) continue; // Not resolved yet; leave it for the next run.

      for (const answer of question.answers) {
        const given = parseScoreline(answer.answer);
        if (!given) continue;

        const points = scorePrediction(given, correct, rules);

        await this.prisma.predictionAnswer.update({
          where: { id: answer.id },
          data: { pointsAwarded: points, scoredAt: new Date() },
        });

        if (points > 0) {
          await this.loyalty.award(answer.userId, {
            points,
            reason: 'prediction',
            sourceEntityType: 'prediction_answer',
            sourceEntityId: answer.id,
            // The answer id, so re-running the scorer awards once. Not the round id, which
            // would collapse every supporter's award into one key.
            idempotencyKey: `prediction:${answer.id}`,
          });
          pointsAwarded += points;
        }
        scored += 1;
      }
    }

    await this.prisma.$transaction([
      this.prisma.predictionRound.update({
        where: { id: roundId },
        data: { status: 'scored' },
      }),
      // Freeze the rules. From here the trigger refuses any edit to them, so a later
      // change has to become a new version and this round keeps what it was judged under.
      this.prisma.predictionRules.update({
        where: { id: round.rulesId },
        data: { isImmutable: true },
      }),
    ]);

    this.logger.log({ roundId, scored, pointsAwarded }, 'Prediction round scored');
    return { scored, pointsAwarded };
  }
}
