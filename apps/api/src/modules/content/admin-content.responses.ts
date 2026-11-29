import { ApiProperty } from '@nestjs/swagger';

/** Response models for the admin content endpoints. See admin-squad.responses.ts for why
 * each class is used both as the @ApiOkResponse type and the controller's return type. */

export class AdminCategoryDto {
  @ApiProperty() slug!: string;

  /** Locale → display name, e.g. `{ "ar": "أخبار", "en": "News" }`. */
  @ApiProperty({ type: Object, additionalProperties: { type: 'string' } })
  names!: Record<string, string>;
}

export class AdminArticleRowDto {
  @ApiProperty() id!: string;
  @ApiProperty() slug!: string;
  @ApiProperty({ enum: ['draft', 'scheduled', 'published', 'archived'] })
  status!: 'draft' | 'scheduled' | 'published' | 'archived';
  @ApiProperty() version!: number;
  @ApiProperty() isFeatured!: boolean;

  @ApiProperty({ nullable: true, type: String })
  publishedAt!: string | null;

  @ApiProperty() updatedAt!: string;

  @ApiProperty({ nullable: true, type: String })
  categorySlug!: string | null;

  @ApiProperty({ type: [String] })
  locales!: string[];

  @ApiProperty() title!: string;
}

export class AdminArticlePageDto {
  @ApiProperty({ type: [AdminArticleRowDto] })
  items!: AdminArticleRowDto[];

  @ApiProperty({ nullable: true, type: String })
  nextCursor!: string | null;
}

export class AdminArticleTranslationDto {
  @ApiProperty() locale!: string;
  @ApiProperty() title!: string;

  @ApiProperty({ nullable: true, type: String })
  summary!: string | null;

  @ApiProperty() body!: string;
}

export class AdminCoverImageDto {
  @ApiProperty() id!: string;

  @ApiProperty({ required: false })
  url?: string;

  @ApiProperty({ required: false, nullable: true, type: String })
  altText?: string | null;
}

export class AdminArticleDetailDto {
  @ApiProperty() id!: string;
  @ApiProperty() slug!: string;
  @ApiProperty({ enum: ['draft', 'scheduled', 'published', 'archived'] })
  status!: 'draft' | 'scheduled' | 'published' | 'archived';
  @ApiProperty() version!: number;
  @ApiProperty() isFeatured!: boolean;

  @ApiProperty({ nullable: true, type: String })
  categorySlug!: string | null;

  @ApiProperty({ nullable: true, type: AdminCoverImageDto })
  coverImage!: AdminCoverImageDto | null;

  @ApiProperty({ nullable: true, type: String })
  publishedAt!: string | null;

  @ApiProperty({ type: [AdminArticleTranslationDto] })
  translations!: AdminArticleTranslationDto[];
}
