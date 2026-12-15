import { ApiProperty } from '@nestjs/swagger';

/** Response models for the public video endpoints. */

export class VideoThumbnailDto {
  @ApiProperty() url!: string;

  @ApiProperty({ nullable: true, type: String })
  altText!: string | null;
}

/**
 * One video, the same shape in the list and on its own.
 *
 * The description travels with the list on purpose. It is short (an article's body is
 * not), and the player can then show everything on its first frame instead of waiting on a
 * second request to say what the supporter is watching.
 */
export class VideoDto {
  @ApiProperty() id!: string;
  @ApiProperty() title!: string;

  @ApiProperty({ nullable: true, type: String })
  description!: string | null;

  @ApiProperty({
    description:
      'HTTPS address of an MP4 file or an HLS playlist, or of a YouTube video for a highlight read from the club website',
  })
  sourceUrl!: string;

  /** Null when the club supplied no picture; the app draws the horse instead. */
  @ApiProperty({ nullable: true, type: VideoThumbnailDto })
  thumbnail!: VideoThumbnailDto | null;

  /** Null for a website highlight whose length the website does not record; the card shows none. */
  @ApiProperty({ nullable: true, type: Number })
  durationSeconds!: number | null;

  /** Always set: only dated videos are public. */
  @ApiProperty() publishedAt!: string;

  @ApiProperty() isFeatured!: boolean;

  /** The locale actually served, which may differ from the one requested. */
  @ApiProperty() locale!: string;
  @ApiProperty() isFallbackLocale!: boolean;
}

export class VideoPageDto {
  @ApiProperty({ type: [VideoDto] })
  items!: VideoDto[];

  @ApiProperty({ nullable: true, type: String })
  nextCursor!: string | null;
}
