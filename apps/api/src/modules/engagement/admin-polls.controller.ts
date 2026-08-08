import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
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
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

import {
  CurrentUser,
  RequirePermissions,
  type AuthenticatedUser,
} from '@/shared/authz/authz.decorators';
import { PERMISSIONS } from '@/shared/authz/permissions';
import { AdminPollsService } from './admin-polls.service';

export class AdminPollRowDto {
  @ApiProperty() id!: string;
  @ApiProperty() type!: string;
  @ApiProperty() status!: string;
  @ApiProperty() question!: string;
  @ApiProperty() opensAt!: string;
  @ApiProperty() closesAt!: string;

  /** What the supporter-facing API would say right now. */
  @ApiProperty() open!: boolean;

  @ApiProperty() totalVotes!: number;
  @ApiProperty() optionCount!: number;
}

export class MotmCreatedDto {
  @ApiProperty() id!: string;

  /** How many options were generated from the lineup or squad. */
  @ApiProperty() options!: number;
}

export class PollStatusDto {
  @ApiProperty() id!: string;
  @ApiProperty() status!: string;
}

class CreateMotmPollDto {
  @ApiProperty({ description: 'The fixture this poll is about' })
  @IsUUID('all')
  matchId!: string;

  @ApiProperty({ example: 'من هو رجل المباراة؟' })
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  questionAr!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  questionHe?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  questionEn?: string;

  @ApiProperty({ description: 'Hours the poll stays open', example: 48 })
  @IsInt()
  hoursOpen!: number;
}

class SetStatusDto {
  @ApiProperty({ enum: ['draft', 'open', 'closed'] })
  @IsIn(['draft', 'open', 'closed'])
  status!: 'draft' | 'open' | 'closed';
}

/**
 * Poll management.
 *
 * Until this existed a poll could only be created by running a seed script on the server,
 * which is not a thing a club's media officer can do on a Sunday evening — and Man of the
 * Match is worth nothing if it cannot be opened in the twenty minutes after a final whistle.
 */
@ApiTags('admin')
@Controller({ path: 'admin/polls', version: '1' })
export class AdminPollsController {
  constructor(private readonly polls: AdminPollsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.MATCH_MANAGE)
  @ApiOperation({ summary: 'Every poll, including drafts and closed ones' })
  @ApiOkResponse({ type: [AdminPollRowDto] })
  list(): Promise<AdminPollRowDto[]> {
    return this.polls.list();
  }

  @Post('motm')
  @RequirePermissions(PERMISSIONS.MATCH_MANAGE)
  @ApiOperation({
    summary: 'Open a Man of the Match poll for a fixture',
    description:
      'Options are generated from the squad that played, so nobody types eleven names ' +
      'while the crowd is still leaving.',
  })
  @ApiCreatedResponse({ type: MotmCreatedDto })
  createMotm(
    @Body() dto: CreateMotmPollDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<MotmCreatedDto> {
    return this.polls.createMotm(dto, user.id);
  }

  @Patch(':id/status')
  @RequirePermissions(PERMISSIONS.MATCH_MANAGE)
  @ApiOperation({
    summary: 'Open or close a poll',
    description:
      'Closing early is honoured immediately. Re-opening does not extend the closing time ' +
      'on its own — the clock is what ends voting, and a status alone cannot revive a poll ' +
      'whose moment has passed.',
  })
  @ApiOkResponse({ type: PollStatusDto })
  setStatus(
    @Param('id') id: string,
    @Body() dto: SetStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PollStatusDto> {
    return this.polls.setStatus(id, dto.status, user.id);
  }
}
