import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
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
import { OkDto } from '@/shared/http/ok.dto';
import { AppealsService } from './appeals.service';
import { ModerationService } from './moderation.service';

export class AppealDecisionRefDto {
  @ApiProperty() action!: string;
  @ApiProperty() reason!: string;

  @ApiProperty({ nullable: true, type: String })
  postId!: string | null;

  @ApiProperty({ nullable: true, type: String })
  commentId!: string | null;

  @ApiProperty() decidedAt!: string;
}

export class AdminAppealDto {
  @ApiProperty() id!: string;

  @ApiProperty({ enum: ['open', 'upheld', 'overturned'] })
  status!: 'open' | 'upheld' | 'overturned';

  @ApiProperty() body!: string;
  @ApiProperty() createdAt!: string;

  @ApiProperty({ nullable: true, type: String, description: 'Appellant email' })
  appellant!: string | null;

  @ApiProperty({ type: AppealDecisionRefDto })
  decision!: AppealDecisionRefDto;

  @ApiProperty({ nullable: true, type: String })
  decisionNote!: string | null;
}

class DecideAppealDto {
  @ApiProperty({ enum: ['upheld', 'overturned'] })
  @IsIn(['upheld', 'overturned'])
  outcome!: 'upheld' | 'overturned';

  @ApiProperty({ maxLength: 1000, description: 'The reply the supporter reads' })
  @IsString()
  @MinLength(3)
  @MaxLength(1000)
  note!: string;
}

export class QueueAuthorDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
}

export class QueueItemDto {
  @ApiProperty() reportId!: string;
  @ApiProperty() reason!: string;

  @ApiProperty({ nullable: true, type: String })
  detail!: string | null;

  @ApiProperty() reportedAt!: string;
  @ApiProperty() reportCount!: number;

  @ApiProperty({ enum: ['post', 'comment'] })
  kind!: 'post' | 'comment';

  @ApiProperty() contentId!: string;
  @ApiProperty() body!: string;
  @ApiProperty() status!: string;

  @ApiProperty({ type: QueueAuthorDto })
  author!: QueueAuthorDto;

  /** How many times this author has been actioned before. Context, not a verdict. */
  @ApiProperty() priorActions!: number;
}

export class SuspensionDto {
  @ApiProperty() userId!: string;
  @ApiProperty() name!: string;
  @ApiProperty() reason!: string;

  @ApiProperty({ nullable: true, type: String })
  until!: string | null;

  @ApiProperty() since!: string;
}

export class BlockedWordRowDto {
  @ApiProperty() id!: string;
  @ApiProperty() word!: string;

  /** `block` refuses the post. `flag` publishes it and reports it for review. */
  @ApiProperty() severity!: string;

  @ApiProperty() createdAt!: Date;
}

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
  constructor(
    private readonly moderation: ModerationService,
    private readonly appeals: AppealsService,
  ) {}

  @Get('queue')
  @RequirePermissions(PERMISSIONS.COMMUNITY_MODERATE)
  @ApiOperation({
    summary: 'What needs looking at, most-reported first',
    description:
      'Counts distinct supporters, because one supporter reporting the same post ten times ' +
      'is one report — otherwise a small group decides what a moderator sees first.',
  })
  @ApiOkResponse({ type: [QueueItemDto] })
  queue(@Query('limit') limit?: number): Promise<QueueItemDto[]> {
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
  @ApiCreatedResponse({ type: OkDto })
  act(@Body() dto: ActDto, @CurrentUser() user: AuthenticatedUser): Promise<OkDto> {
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
  @ApiCreatedResponse({ type: OkDto })
  dismiss(
    @Param('id') id: string,
    @Body() dto: DismissDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OkDto> {
    return this.moderation.dismiss(user.id, id, dto.reason);
  }

  @Get('suspensions')
  @RequirePermissions(PERMISSIONS.COMMUNITY_MODERATE)
  @ApiOperation({ summary: 'Who is currently barred from posting, and why' })
  @ApiOkResponse({ type: [SuspensionDto] })
  suspensions(): Promise<SuspensionDto[]> {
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
  @ApiCreatedResponse({ type: OkDto })
  suspend(
    @Param('userId') userId: string,
    @Body() dto: SuspendDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OkDto> {
    return this.moderation.suspend(user.id, userId, dto.reason, dto.days ?? null);
  }

  @Post('suspend/:userId/lift')
  @RequirePermissions(PERMISSIONS.COMMUNITY_BAN)
  @ApiOperation({ summary: 'Lift a suspension' })
  @ApiCreatedResponse({ type: OkDto })
  lift(
    @Param('userId') userId: string,
    @Body() dto: DismissDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OkDto> {
    return this.moderation.liftSuspension(user.id, userId, dto.reason);
  }

  @Get('words')
  @RequirePermissions(PERMISSIONS.COMMUNITY_MODERATE)
  @ApiOperation({ summary: 'The blocked-word list' })
  @ApiOkResponse({ type: [BlockedWordRowDto] })
  words(): Promise<BlockedWordRowDto[]> {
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
  @ApiCreatedResponse({ type: OkDto })
  addWord(
    @Body() dto: BlockedWordDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OkDto> {
    return this.moderation.addWord(user.id, dto.word, dto.severity);
  }

  @Delete('words/:word')
  @RequirePermissions(PERMISSIONS.COMMUNITY_MODERATE)
  @ApiOperation({ summary: 'Remove a word' })
  @ApiCreatedResponse({ type: OkDto })
  removeWord(
    @Param('word') word: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OkDto> {
    return this.moderation.removeWord(user.id, word);
  }

  @Get('appeals')
  @RequirePermissions(PERMISSIONS.COMMUNITY_MODERATE)
  @ApiOperation({
    summary: 'Appeals, open first and oldest first',
    description: 'The queue is a promise that filing gets read in order.',
  })
  @ApiOkResponse({ type: [AdminAppealDto] })
  listAppeals(@Query('status') status?: string): Promise<AdminAppealDto[]> {
    const filter =
      status === 'upheld' || status === 'overturned' || status === 'open'
        ? status
        : ('open' as const);
    return this.appeals.adminList(filter);
  }

  @Post('appeals/:id/decide')
  @RequirePermissions(PERMISSIONS.COMMUNITY_MODERATE)
  @ApiOperation({
    summary: 'Answer an appeal',
    description:
      'Overturning actually reverses the original decision — restores the content or ' +
      'lifts the suspension — through the same moderation paths that made it. The note ' +
      'is the reply the supporter reads.',
  })
  @ApiCreatedResponse({ type: OkDto })
  decideAppeal(
    @Param('id') id: string,
    @Body() dto: DecideAppealDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OkDto> {
    return this.appeals.decide(user.id, id, dto.outcome, dto.note);
  }
}
