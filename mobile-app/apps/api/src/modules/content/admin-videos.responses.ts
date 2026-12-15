import { ApiProperty } from '@nestjs/swagger';

/** Response models for the admin video endpoints. See admin-content.responses.ts. */

export class AdminVideoRowDto {
  @ApiProperty() id!: string;

  @ApiProperty({ enum: ['draft', 'published'] })
  status!: 'draft' | 'published';

  /** Arabic, then English, then Hebrew — whichever exists first. */
  @ApiProperty() title!: string;

  @ApiProperty({ nullable: true, type: String })
  publishedAt!: string | null;

  @ApiProperty() isFeatured!: boolean;
  /** Null for a website highlight whose length the website does not record. */
  @ApiProperty({ nullable: true, type: Number })
  durationSeconds!: number | null;

  @ApiProperty({ nullable: true, type: String })
  thumbnailUrl!: string | null;

  @ApiProperty() updatedAt!: string;
}

export class AdminVideoPageDto {
  @ApiProperty({ type: [AdminVideoRowDto] })
  items!: AdminVideoRowDto[];

  @ApiProperty({ nullable: true, type: String })
  nextCursor!: string | null;
}

export class AdminVideoThumbnailDto {
  @ApiProperty() id!: string;
  @ApiProperty() url!: string;

  @ApiProperty({ nullable: true, type: String })
  altText!: string | null;
}

export class AdminVideoTranslationDto {
  @ApiProperty({ enum: ['ar', 'he', 'en'] })
  locale!: string;

  @ApiProperty() title!: string;

  @ApiProperty({ nullable: true, type: String })
  description!: string | null;
}

export class AdminVideoDetailDto {
  @ApiProperty() id!: string;

  @ApiProperty({ enum: ['draft', 'published'] })
  status!: 'draft' | 'published';

  @ApiProperty() sourceUrl!: string;
  /** Null for a website highlight whose length the website does not record. */
  @ApiProperty({ nullable: true, type: Number })
  durationSeconds!: number | null;
  @ApiProperty() isFeatured!: boolean;

  @ApiProperty({ nullable: true, type: String })
  publishedAt!: string | null;

  /** Null when there is none, or when the stored one can no longer be shown. */
  @ApiProperty({ nullable: true, type: AdminVideoThumbnailDto })
  thumbnail!: AdminVideoThumbnailDto | null;

  @ApiProperty({ type: [AdminVideoTranslationDto] })
  translations!: AdminVideoTranslationDto[];
}

export class AdminVideoIdDto {
  @ApiProperty() id!: string;
}

export class AdminVideoStatusDto {
  @ApiProperty() id!: string;

  @ApiProperty({ enum: ['draft', 'published'] })
  status!: 'draft' | 'published';

  @ApiProperty({ nullable: true, type: String })
  publishedAt!: string | null;
}
