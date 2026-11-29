import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

import { CurrentUser, Public, type AuthenticatedUser } from '@/shared/authz/authz.decorators';
import { AppealsService } from './appeals.service';
import {
  AppealableDecisionDto,
  AppealFiledDto,
  CommentCreatedDto,
  FeedDto,
  LikeResultDto,
  PostCreatedDto,
  PostDetailDto,
} from './community.responses';
import { OkDto } from '@/shared/http/ok.dto';
import { CommunityService } from './community.service';

const REPORT_REASONS = [
  'spam',
  'abuse',
  'hate',
  'harassment',
  'violence',
  'illegal',
  'other',
] as const;

class CreatePostDto {
  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  body!: string;

  @ApiProperty({ required: false, description: 'Post into a match room' })
  @IsOptional()
  @IsUUID('all')
  matchId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID('all')
  imageAssetId?: string;
}

class CreateCommentDto {
  @ApiProperty({ maxLength: 1000 })
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  body!: string;

  @ApiProperty({ required: false, description: 'Reply to a comment. One level only.' })
  @IsOptional()
  @IsUUID('all')
  parentId?: string;
}

class FileAppealDto {
  @ApiProperty()
  @IsUUID('all')
  moderationEventId!: string;

  @ApiProperty({ maxLength: 1000, description: "The supporter's case, in their words" })
  @IsString()
  @MinLength(10)
  @MaxLength(1000)
  body!: string;
}

class ReportDto {
  @ApiProperty({ enum: REPORT_REASONS })
  @IsIn(REPORT_REASONS)
  reason!: (typeof REPORT_REASONS)[number];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  detail?: string;
}

/**
 * The supporter community.
 *
 * Every route checks the feature flag, and a switched-off community answers 404 rather than
 * 403 — there is nothing here to be refused access to, and 403 would tell somebody the club is
 * building one.
 *
 * Reading is public so a supporter can see the feed before signing in. Posting is not, and is
 * behind a *second* flag, so the club can open a read-only feed on a weekend when one
 * moderator is on the rota.
 */
@ApiTags('community')
@Controller({ path: 'community', version: '1' })
export class CommunityController {
  constructor(
    private readonly community: CommunityService,
    private readonly appeals: AppealsService,
  ) {}

  @Get('feed')
  @Public()
  @ApiOperation({
    summary: 'The feed',
    description:
      'Pinned posts first, then newest. Blocked supporters are filtered in both ' +
      'directions — a block that works one way is one somebody can watch you through.',
  })
  @ApiOkResponse({ type: FeedDto })
  feed(
    @CurrentUser() user?: AuthenticatedUser,
    @Query('matchId') matchId?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: number,
  ): Promise<FeedDto> {
    return this.community.feed(user?.id ?? null, {
      ...(matchId ? { matchId } : {}),
      ...(cursor ? { cursor } : {}),
      ...(limit ? { limit: Number(limit) } : {}),
    });
  }

  @Get('posts/:id')
  @Public()
  @ApiOperation({ summary: 'A post and its comments' })
  @ApiOkResponse({ type: PostDetailDto })
  post(
    @Param('id') id: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<PostDetailDto> {
    return this.community.post(id, user?.id ?? null);
  }

  @Post('posts')
  @ApiOperation({
    summary: 'Post something',
    description:
      'Checked in order: may this person post, is this the same thing they just said, does ' +
      'it trip the word list. Putting the word list first would let somebody suspended for ' +
      'abuse learn which words the filter catches, one attempt at a time.',
  })
  @ApiCreatedResponse({ type: PostCreatedDto })
  create(
    @Body() dto: CreatePostDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PostCreatedDto> {
    return this.community.createPost(user.id, dto.body, {
      ...(dto.matchId ? { matchId: dto.matchId } : {}),
      ...(dto.imageAssetId ? { imageAssetId: dto.imageAssetId } : {}),
    });
  }

  @Delete('posts/:id')
  @ApiOperation({ summary: 'Delete your own post' })
  @ApiOkResponse({ type: OkDto })
  remove(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser): Promise<OkDto> {
    return this.community.deleteOwnPost(user.id, id);
  }

  @Post('posts/:id/comments')
  @ApiOperation({ summary: 'Comment, or reply to a comment' })
  @ApiCreatedResponse({ type: CommentCreatedDto })
  comment(
    @Param('id') id: string,
    @Body() dto: CreateCommentDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<CommentCreatedDto> {
    return this.community.comment(user.id, id, dto.body, dto.parentId);
  }

  @Post('posts/:id/like')
  @ApiOperation({
    summary: 'Like or unlike',
    description:
      'A toggle rather than two endpoints: the client’s idea of the current state is the ' +
      'thing most likely to be stale.',
  })
  @ApiCreatedResponse({ type: LikeResultDto })
  like(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<LikeResultDto> {
    return this.community.toggleLike(user.id, id);
  }

  @Post('posts/:id/report')
  @ApiOperation({
    summary: 'Report a post',
    description:
      'One report per supporter per item. Reporting the same post ten times is one ' +
      'supporter, not ten reports.',
  })
  @ApiCreatedResponse({ type: OkDto })
  reportPost(
    @Param('id') id: string,
    @Body() dto: ReportDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OkDto> {
    return this.community.report(user.id, { postId: id }, dto.reason, dto.detail);
  }

  @Post('comments/:id/report')
  @ApiOperation({ summary: 'Report a comment' })
  @ApiCreatedResponse({ type: OkDto })
  reportComment(
    @Param('id') id: string,
    @Body() dto: ReportDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OkDto> {
    return this.community.report(user.id, { commentId: id }, dto.reason, dto.detail);
  }

  @Post('block/:userId')
  @ApiOperation({
    summary: 'Stop seeing somebody',
    description:
      'They stop seeing you too. A one-way block is one somebody can watch you through.',
  })
  @ApiCreatedResponse({ type: OkDto })
  block(
    @Param('userId') userId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OkDto> {
    return this.community.block(user.id, userId);
  }

  @Delete('block/:userId')
  @ApiOperation({ summary: 'Unblock somebody' })
  @ApiOkResponse({ type: OkDto })
  unblock(
    @Param('userId') userId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OkDto> {
    return this.community.unblock(user.id, userId);
  }

  @Get('appeals/mine')
  @ApiOperation({
    summary: 'Moderation decisions about the caller, and any appeals they filed',
    description:
      'The honest version of content silently disappearing: what was decided, why, and ' +
      'what the answer to the appeal was. Only decisions that targeted the caller.',
  })
  @ApiOkResponse({ type: [AppealableDecisionDto] })
  myAppeals(@CurrentUser() user: AuthenticatedUser): Promise<AppealableDecisionDto[]> {
    return this.appeals.mine(user.id);
  }

  @Post('appeals')
  @ApiOperation({
    summary: 'Appeal a moderation decision',
    description:
      'One appeal per decision, ever — the constraint is the policy. The decision must ' +
      'have targeted the caller, and only hide, remove and suspend can be appealed.',
  })
  @ApiCreatedResponse({ type: AppealFiledDto })
  fileAppeal(
    @Body() dto: FileAppealDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AppealFiledDto> {
    return this.appeals.file(user.id, dto.moderationEventId, dto.body);
  }
}
