import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import {
  CurrentUser,
  RequirePermissions,
  type AuthenticatedUser,
} from '@/shared/authz/authz.decorators';
import { PERMISSIONS } from '@/shared/authz/permissions';
import { MatchOperatorService } from './match-operator.service';

export class OperatorTeamDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
}

export class OperatorEventDto {
  @ApiProperty() id!: string;
  @ApiProperty() type!: string;
  @ApiProperty() minute!: number;

  @ApiProperty({ nullable: true, type: Number })
  stoppageMinute!: number | null;

  @ApiProperty({ nullable: true, type: String })
  teamId!: string | null;

  @ApiProperty() retracted!: boolean;

  @ApiProperty({ nullable: true, type: String })
  retractedReason!: string | null;
}

export class OperatorViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() status!: string;

  @ApiProperty({
    enum: ['active', 'paused'],
    nullable: true,
    description:
      'active: the live data feed is updating this match, and the first entry recorded here takes it over. paused: staff have taken it over. null: entered by hand only.',
  })
  liveFeed!: 'active' | 'paused' | null;

  @ApiProperty({ nullable: true, type: Number })
  minute!: number | null;

  @ApiProperty({ nullable: true, type: Number })
  homeScore!: number | null;

  @ApiProperty({ nullable: true, type: Number })
  awayScore!: number | null;

  @ApiProperty({ type: OperatorTeamDto })
  homeTeam!: OperatorTeamDto;

  @ApiProperty({ type: OperatorTeamDto })
  awayTeam!: OperatorTeamDto;

  @ApiProperty({ type: [OperatorEventDto] })
  events!: OperatorEventDto[];
}

export class OperatorStatusResultDto {
  @ApiProperty() status!: string;

  @ApiProperty({ nullable: true, type: Number })
  homeScore!: number | null;

  @ApiProperty({ nullable: true, type: Number })
  awayScore!: number | null;
}

export class OperatorMinuteDto {
  @ApiProperty({ nullable: true, type: Number })
  minute!: number | null;
}

export class EventRecordedDto {
  @ApiProperty() eventId!: string;
  @ApiProperty() homeScore!: number;
  @ApiProperty() awayScore!: number;
}

export class ScoreDto {
  @ApiProperty() homeScore!: number;
  @ApiProperty() awayScore!: number;
}

const EVENT_TYPES = [
  'goal',
  'own_goal',
  'penalty_scored',
  'penalty_missed',
  'yellow_card',
  'second_yellow',
  'red_card',
  'substitution',
  'var_review',
] as const;

class SetStatusDto {
  @IsIn(['scheduled', 'live', 'half_time', 'finished', 'postponed', 'cancelled'])
  status!: 'scheduled' | 'live' | 'half_time' | 'finished' | 'postponed' | 'cancelled';
}

class SetMinuteDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(130)
  minute?: number;
}

class AddEventDto {
  @IsIn(EVENT_TYPES)
  type!: (typeof EVENT_TYPES)[number];

  @IsInt()
  @Min(0)
  @Max(130)
  minute!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  stoppageMinute?: number;

  @IsOptional()
  @IsString()
  teamId?: string;

  @IsOptional()
  @IsString()
  playerId?: string;

  @IsOptional()
  @IsString()
  relatedPlayerId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}

class RetractDto {
  // Required, and not trivially satisfiable. A retraction with no explanation is
  // indistinguishable from a mistake after the fact.
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  reason!: string;
}

@ApiTags('admin/match-operator')
@Controller({ path: 'admin/football/matches', version: '1' })
export class MatchOperatorController {
  constructor(private readonly operator: MatchOperatorService) {}

  @Get(':id/operator')
  @RequirePermissions(PERMISSIONS.MATCH_OPERATE)
  @ApiOperation({
    summary: 'Operator view of a match',
    description: 'Includes retracted events, which the public timeline hides.',
  })
  @ApiOkResponse({ type: OperatorViewDto })
  timeline(@Param('id') id: string): Promise<OperatorViewDto> {
    return this.operator.operatorTimeline(id);
  }

  @Patch(':id/status')
  @RequirePermissions(PERMISSIONS.MATCH_OPERATE)
  @ApiOperation({ summary: 'Kick off, half time, full time' })
  @ApiOkResponse({ type: OperatorStatusResultDto })
  setStatus(
    @Param('id') id: string,
    @Body() dto: SetStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OperatorStatusResultDto> {
    return this.operator.setStatus(id, dto.status, user.id);
  }

  @Patch(':id/minute')
  @RequirePermissions(PERMISSIONS.MATCH_OPERATE)
  @ApiOperation({ summary: 'Update the clock' })
  @ApiOkResponse({ type: OperatorMinuteDto })
  async setMinute(
    @Param('id') id: string,
    @Body() dto: SetMinuteDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OperatorMinuteDto> {
    await this.operator.setMinute(id, dto.minute ?? null, user.id);
    return { minute: dto.minute ?? null };
  }

  @Post(':id/events')
  @RequirePermissions(PERMISSIONS.MATCH_OPERATE)
  @ApiOperation({
    summary: 'Record an event',
    description:
      'The score is recomputed from the surviving goal events rather than entered, so a ' +
      'timeline cannot disagree with its own scoreline.',
  })
  @ApiCreatedResponse({ type: EventRecordedDto })
  addEvent(
    @Param('id') id: string,
    @Body() dto: AddEventDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<EventRecordedDto> {
    return this.operator.addEvent(id, dto, user.id);
  }

  @Delete(':id/events/:eventId')
  @RequirePermissions(PERMISSIONS.MATCH_OPERATE)
  @ApiOperation({
    summary: 'Retract an event',
    description:
      'Soft delete with a required reason. The row is retained so the sequence of what ' +
      'was announced and then withdrawn stays reconstructable.',
  })
  @ApiOkResponse({ type: ScoreDto })
  retract(
    @Param('id') id: string,
    @Param('eventId') eventId: string,
    @Body() dto: RetractDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ScoreDto> {
    return this.operator.retractEvent(id, eventId, dto.reason, user.id);
  }
}
