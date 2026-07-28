import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

import {
  CurrentUser,
  RequirePermissions,
  type AuthenticatedUser,
} from '@/shared/authz/authz.decorators';
import { PERMISSIONS } from '@/shared/authz/permissions';
import { MatchOperatorService } from './match-operator.service';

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
  @IsIn(EVENT_TYPES as unknown as string[])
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
  timeline(@Param('id') id: string) {
    return this.operator.operatorTimeline(id);
  }

  @Patch(':id/status')
  @RequirePermissions(PERMISSIONS.MATCH_OPERATE)
  @ApiOperation({ summary: 'Kick off, half time, full time' })
  setStatus(
    @Param('id') id: string,
    @Body() dto: SetStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.operator.setStatus(id, dto.status, user.id);
  }

  @Patch(':id/minute')
  @RequirePermissions(PERMISSIONS.MATCH_OPERATE)
  @ApiOperation({ summary: 'Update the clock' })
  async setMinute(
    @Param('id') id: string,
    @Body() dto: SetMinuteDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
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
  addEvent(
    @Param('id') id: string,
    @Body() dto: AddEventDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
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
  retract(
    @Param('id') id: string,
    @Param('eventId') eventId: string,
    @Body() dto: RetractDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.operator.retractEvent(id, eventId, dto.reason, user.id);
  }
}
