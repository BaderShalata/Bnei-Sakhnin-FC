import { ApiProperty } from '@nestjs/swagger';

/**
 * Response models for the club's own posts on the fan page, from the editor's side.
 *
 * The image has the shape of an article's cover in the admin API, so an editor that already
 * reads one reads the other.
 */

export class AdminPostImageDto {
  @ApiProperty() id!: string;

  @ApiProperty({ nullable: true, type: String })
  url!: string | null;

  @ApiProperty({ nullable: true, type: String })
  altText!: string | null;
}

export class AdminPostRowDto {
  @ApiProperty() id!: string;
  @ApiProperty() body!: string;

  /** Null when there is none, or when the stored one can no longer be shown. */
  @ApiProperty({ nullable: true, type: AdminPostImageDto })
  image!: AdminPostImageDto | null;

  @ApiProperty() pinned!: boolean;

  /** Hidden when a moderator has taken it down; removed posts are not listed. */
  @ApiProperty({ enum: ['visible', 'hidden'] })
  status!: 'visible' | 'hidden';

  @ApiProperty() likeCount!: number;
  @ApiProperty() commentCount!: number;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}

export class AdminPostPageDto {
  @ApiProperty({ type: [AdminPostRowDto] })
  items!: AdminPostRowDto[];

  @ApiProperty({ nullable: true, type: String })
  nextCursor!: string | null;

  /** Whether supporters can see the fan page at all (`community.enabled`). */
  @ApiProperty() feedOpen!: boolean;

  /** Whether supporters may write posts of their own (`community.posting`). */
  @ApiProperty() fansCanPost!: boolean;
}
