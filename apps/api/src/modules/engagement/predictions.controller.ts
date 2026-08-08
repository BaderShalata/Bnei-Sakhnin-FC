import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

import {
  CurrentUser,
  Public,
  RequirePermissions,
  type AuthenticatedUser,
} from '@/shared/authz/authz.decorators';
import { PERMISSIONS } from '@/shared/authz/permissions';
import { PredictionsService } from './predictions.service';
import { AnswerAcceptedDto, PredictionRoundDto, RoundScoredDto } from './engagement.responses';

class AnswerDto {
  @ApiProperty({ example: 2 })
  @Type(() => Number)
  @IsInt({ message: 'Enter a whole number of goals' })
  @Min(0)
  // 99 rather than unbounded: a scoreline is not a place to accept an integer big enough to
  // make the rendering interesting.
  @Max(99)
  home!: number;

  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt({ message: 'Enter a whole number of goals' })
  @Min(0)
  @Max(99)
  away!: number;
}

@ApiTags('predictions')
@Controller({ path: 'predictions', version: '1' })
export class PredictionsController {
  constructor(private readonly predictions: PredictionsService) {}

  @Get('rounds')
  @Public()
  @ApiOperation({ summary: 'Prediction rounds, with the caller’s own answers if signed in' })
  @ApiOkResponse({ type: [PredictionRoundDto] })
  rounds(@CurrentUser() user: AuthenticatedUser | undefined): Promise<PredictionRoundDto[]> {
    return this.predictions.list(user?.id ?? null);
  }

  @Post('questions/:id/answer')
  @ApiOperation({
    summary: 'Answer a prediction, or change an existing answer',
    description:
      'Accepted only before the round deadline. Changing an answer before then is allowed ' +
      'on purpose — the deadline is the commitment, not the first submission.',
  })
  @ApiCreatedResponse({ type: AnswerAcceptedDto })
  answer(
    @Param('id') id: string,
    @Body() dto: AnswerDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AnswerAcceptedDto> {
    return this.predictions.answer(id, { home: dto.home, away: dto.away }, user.id);
  }

  @Post('rounds/:id/score')
  @RequirePermissions(PERMISSIONS.MATCH_MANAGE)
  @ApiOperation({
    summary: 'Score a finished round',
    description:
      'Idempotent: the loyalty award is keyed on the answer, so running it twice pays out ' +
      'once. Scores under the rules snapshot the round was attached to, never the current ' +
      'ones, and freezes that snapshot afterwards.',
  })
  @ApiCreatedResponse({ type: RoundScoredDto })
  score(@Param('id') id: string): Promise<RoundScoredDto> {
    return this.predictions.scoreRound(id);
  }
}
