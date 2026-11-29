import { ApiProperty } from '@nestjs/swagger';

/** Response models for polls, predictions and the loyalty ledger. */

export class PollOptionDto {
  @ApiProperty() id!: string;
  @ApiProperty() label!: string;

  @ApiProperty({ nullable: true, type: String })
  playerId!: string | null;

  /** Null until results may be shown. */
  @ApiProperty({ nullable: true, type: Number })
  voteCount!: number | null;

  @ApiProperty() votedByMe!: boolean;
}

export class PollDto {
  @ApiProperty() id!: string;
  @ApiProperty() type!: string;
  @ApiProperty() question!: string;

  @ApiProperty({ nullable: true, type: String })
  description!: string | null;

  @ApiProperty({ nullable: true, type: String })
  matchId!: string | null;

  @ApiProperty() multiSelect!: boolean;
  @ApiProperty() maxSelections!: number;
  @ApiProperty() opensAt!: string;
  @ApiProperty() closesAt!: string;

  /** Whether this supporter may still cast a vote, decided server-side. */
  @ApiProperty() open!: boolean;
  @ApiProperty() hasVoted!: boolean;

  @ApiProperty({ nullable: true, type: Number })
  totalVotes!: number | null;

  @ApiProperty({ type: [PollOptionDto] })
  options!: PollOptionDto[];

  @ApiProperty() locale!: string;
  @ApiProperty() isFallbackLocale!: boolean;
}

export class PredictionQuestionDto {
  @ApiProperty() id!: string;
  @ApiProperty() matchId!: string;
  @ApiProperty() kickoffAt!: string;
  @ApiProperty() type!: string;

  /** The caller's answer as submitted — a structural JSON value, e.g. { home, away }. */
  @ApiProperty({ nullable: true, type: Object })
  myAnswer!: unknown;

  @ApiProperty({ nullable: true, type: Number })
  pointsAwarded!: number | null;

  /** Null until the question is resolved. */
  @ApiProperty({ nullable: true, type: Object })
  correctAnswer!: unknown;
}

export class PredictionRoundDto {
  @ApiProperty() id!: string;
  @ApiProperty() label!: string;
  @ApiProperty() status!: string;
  @ApiProperty() deadlineAt!: string;

  /** Computed server-side, so a phone with the wrong clock cannot offer a dead form. */
  @ApiProperty() open!: boolean;

  @ApiProperty({ type: [PredictionQuestionDto] })
  questions!: PredictionQuestionDto[];
}

export class AnswerAcceptedDto {
  @ApiProperty({ enum: [true] })
  accepted!: true;
}

export class RoundScoredDto {
  @ApiProperty() scored!: number;
  @ApiProperty() pointsAwarded!: number;
}

export class LoyaltyMovementRowDto {
  @ApiProperty() points!: number;
  @ApiProperty() balanceAfter!: number;
  @ApiProperty() reason!: string;
  @ApiProperty() createdAt!: string;
}

export class LoyaltyMeDto {
  @ApiProperty() balance!: number;

  @ApiProperty({ type: [LoyaltyMovementRowDto] })
  history!: LoyaltyMovementRowDto[];
}

export class LeaderboardEntryDto {
  @ApiProperty() rank!: number;

  /** Display name, or a neutral label — never an email address. */
  @ApiProperty() name!: string;

  @ApiProperty() isMe!: boolean;
  @ApiProperty() balance!: number;
}

export class LeaderboardMeDto {
  @ApiProperty() rank!: number;
  @ApiProperty() balance!: number;
}

export class LeaderboardDto {
  @ApiProperty() total!: number;

  @ApiProperty({ type: [LeaderboardEntryDto] })
  entries!: LeaderboardEntryDto[];

  /** Null when signed out, or not on the board. */
  @ApiProperty({ nullable: true, type: LeaderboardMeDto })
  me!: LeaderboardMeDto | null;
}
