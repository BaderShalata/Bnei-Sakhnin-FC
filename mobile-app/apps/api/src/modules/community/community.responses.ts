import { ApiProperty } from '@nestjs/swagger';

/** Response models for the supporter community — feed, posts, comments, appeals. */

export class PostAuthorDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() isOfficial!: boolean;
}

export class PostImageDto {
  @ApiProperty() url!: string;

  @ApiProperty({ nullable: true, type: String })
  altText!: string | null;
}

export class PostViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() body!: string;

  @ApiProperty({ type: PostAuthorDto })
  author!: PostAuthorDto;

  @ApiProperty() createdAt!: string;

  @ApiProperty({ nullable: true, type: String })
  editedAt!: string | null;

  @ApiProperty() likeCount!: number;
  @ApiProperty() commentCount!: number;
  @ApiProperty() likedByMe!: boolean;
  @ApiProperty() pinned!: boolean;
  @ApiProperty() isOfficial!: boolean;

  /** Null when there is no photo, or the stored one can no longer be shown. */
  @ApiProperty({ nullable: true, type: PostImageDto })
  image!: PostImageDto | null;

  /** True when the caller wrote it, so the app can offer delete without a second call. */
  @ApiProperty() mine!: boolean;
}

export class FeedDto {
  @ApiProperty({ type: [PostViewDto] })
  posts!: PostViewDto[];

  @ApiProperty({ nullable: true, type: String })
  nextCursor!: string | null;
}

export class CommentAuthorDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
}

export class CommentViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() body!: string;

  @ApiProperty({ type: CommentAuthorDto })
  author!: CommentAuthorDto;

  @ApiProperty({ nullable: true, type: String })
  parentId!: string | null;

  @ApiProperty() createdAt!: string;
  @ApiProperty() likeCount!: number;
  @ApiProperty() likedByMe!: boolean;
  @ApiProperty() mine!: boolean;
}

export class PostDetailDto {
  @ApiProperty({ type: PostViewDto })
  post!: PostViewDto;

  @ApiProperty() hidden!: boolean;

  @ApiProperty({ nullable: true, type: String })
  hiddenReason!: string | null;

  @ApiProperty({ type: [CommentViewDto] })
  comments!: CommentViewDto[];
}

export class PostCreatedDto {
  @ApiProperty() id!: string;

  /** True when the word list sent it to the moderation queue as well as publishing it. */
  @ApiProperty() flagged!: boolean;
}

export class CommentCreatedDto {
  @ApiProperty() id!: string;
}

export class LikeResultDto {
  @ApiProperty() liked!: boolean;
  @ApiProperty() count!: number;
}

export class MyAppealDto {
  @ApiProperty() id!: string;

  @ApiProperty({ enum: ['open', 'upheld', 'overturned'] })
  status!: 'open' | 'upheld' | 'overturned';

  @ApiProperty() body!: string;

  @ApiProperty({ nullable: true, type: String })
  decisionNote!: string | null;

  @ApiProperty() createdAt!: string;
}

export class AppealableDecisionDto {
  @ApiProperty() moderationEventId!: string;
  @ApiProperty() action!: string;
  @ApiProperty() reason!: string;
  @ApiProperty() decidedAt!: string;

  @ApiProperty({ nullable: true, type: MyAppealDto })
  appeal!: MyAppealDto | null;
}

export class AppealFiledDto {
  @ApiProperty() id!: string;
}
