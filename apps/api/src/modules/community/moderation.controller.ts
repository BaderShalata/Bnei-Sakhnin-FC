import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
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
import { ModerationService } from './moderation.service';

class ActDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID('all')
  postId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID('all')
  commentId?: string;

  @ApiProperty({ enum: ['hide', 'remove', 'restore'] })
  @IsIn(['hide', 'remove', 'restore'])
  action!: 'hide' | 'remove' | 'restore';

  @ApiProperty({ description: 'Required. This is the record of the decision.' })
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  reason!: string;

  @ApiProperty({ required: false, description: 'For the team. Never shown to the supporter.' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

class DismissDto {
  @ApiProperty()
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  reason!: string;
}

class SuspendDto {
  @ApiProperty()
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  reason!: string;

  @ApiProperty({ required: false, description: 'Omit for indefinite' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(3650)
  days?: number;
}

class BlockedWordDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  word!: string;

  @ApiProperty({ enum: ['block', 'flag'] })
  @IsIn(['block', 'flag'])
  severity!: 'block' | 'flag';
}

/**
 * Moderation.
 *
 * Built before the community it moderates, because the plan makes that a launch gate rather
 * than a follow-up: "do not launch without named moderators and a rota."
 *
 * Not behind the community feature flag, deliberately. A moderator has to be able to reach the
 * queue *after* the flag has been pulled during an incident — which is exactly the moment
 * there is most to look at.
 */
@ApiTags('admin')
@Controller({ path: 'admin/community', version: '1' })
export class ModerationController {
  constructor(private readonly moderation: ModerationService) {}

  @Get('queue')
  @RequirePermissions(PERMISSIONS.COMMUNITY_MODERATE)
  @ApiOperation({
    summary: 'What needs looking at, most-reported first',
    description:
      'Counts distinct supporters, because one supporter reporting the same post ten times ' +
      'is one report — otherwise a small group decides what a moderator sees first.',
  })
  queue(@Query('limit') limit?: number) {
    return this.moderation.queue(limit ? Number(limit) : undefined);
  }

  @Post('act')
  @RequirePermissions(PERMISSIONS.COMMUNITY_MODERATE)
  @ApiOperation({
    summary: 'Hide, remove or restore content',
    description:
      'Closes every open report about the same item in the same transaction — a moderator ' +
      'who hides a post and then finds it still queued will hide it twice.',
  })
  act(@Body() dto: ActDto, @CurrentUser() user: AuthenticatedUser) {
    return this.moderation.act(
      user.id,
      {
        ...(dto.postId ? { postId: dto.postId } : {}),
        ...(dto.commentId ? { commentId: dto.commentId } : {}),
      },
      dto.action,
      dto.reason,
      dto.note,
    );
  }

  @Post('reports/:id/dismiss')
  @RequirePermissions(PERMISSIONS.COMMUNITY_MODERATE)
  @ApiOperation({ summary: 'Nothing wrong with it' })
  dismiss(
    @Param('id') id: string,
    @Body() dto: DismissDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.moderation.dismiss(user.id, id, dto.reason);
  }

  @Get('suspensions')
  @RequirePermissions(PERMISSIONS.COMMUNITY_MODERATE)
  @ApiOperation({ summary: 'Who is currently barred from posting, and why' })
  suspensions() {
    return this.moderation.suspensions();
  }

  @Post('suspend/:userId')
  @RequirePermissions(PERMISSIONS.COMMUNITY_BAN)
  @ApiOperation({
    summary: 'Stop somebody posting',
    description:
      'Does not touch their account. Suspending the account would also stop them buying a ' +
      'ticket, which is a heavier decision than stopping them commenting.',
  })
  suspend(
    @Param('userId') userId: string,
    @Body() dto: SuspendDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.moderation.suspend(user.id, userId, dto.reason, dto.days ?? null);
  }

  @Post('suspend/:userId/lift')
  @RequirePermissions(PERMISSIONS.COMMUNITY_BAN)
  @ApiOperation({ summary: 'Lift a suspension' })
  lift(
    @Param('userId') userId: string,
    @Body() dto: DismissDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.moderation.liftSuspension(user.id, userId, dto.reason);
  }

  @Get('words')
  @RequirePermissions(PERMISSIONS.COMMUNITY_MODERATE)
  @ApiOperation({ summary: 'The blocked-word list' })
  words() {
    return this.moderation.words();
  }

  @Post('words')
  @RequirePermissions(PERMISSIONS.COMMUNITY_MODERATE)
  @ApiOperation({
    summary: 'Add or change a word',
    description:
      '`block` refuses the post; `flag` publishes it and queues it. One list cannot do both ' +
      'jobs — forcing the choice means either over-blocking or under-moderating.',
  })
  addWord(@Body() dto: BlockedWordDto, @CurrentUser() user: AuthenticatedUser) {
    return this.moderation.addWord(user.id, dto.word, dto.severity);
  }

  @Delete('words/:word')
  @RequirePermissions(PERMISSIONS.COMMUNITY_MODERATE)
  @ApiOperation({ summary: 'Remove a word' })
  removeWord(@Param('word') word: string, @CurrentUser() user: AuthenticatedUser) {
    return this.moderation.removeWord(user.id, word);
  }
}
