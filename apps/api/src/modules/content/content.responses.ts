import { ApiProperty } from '@nestjs/swagger';

/** Response models for the public content endpoints. */

export class ArticleCoverDto {
  @ApiProperty() url!: string;

  @ApiProperty({ nullable: true, type: String })
  altText!: string | null;
}

export class ArticleCategoryDto {
  @ApiProperty() slug!: string;
  @ApiProperty() name!: string;
}

export class ArticleSummaryDto {
  @ApiProperty() id!: string;
  @ApiProperty() slug!: string;
  @ApiProperty() title!: string;

  @ApiProperty({ nullable: true, type: String })
  summary!: string | null;

  @ApiProperty({ nullable: true, type: ArticleCoverDto })
  coverImage!: ArticleCoverDto | null;

  @ApiProperty({ nullable: true, type: String })
  publishedAt!: string | null;

  @ApiProperty() isFeatured!: boolean;

  @ApiProperty({ nullable: true, type: ArticleCategoryDto })
  category!: ArticleCategoryDto | null;

  /** The locale actually served, which may differ from the one requested. */
  @ApiProperty() locale!: string;
  @ApiProperty() isFallbackLocale!: boolean;
}

export class ArticleDetailDto extends ArticleSummaryDto {
  @ApiProperty() body!: string;
}

export class ArticlePageDto {
  @ApiProperty({ type: [ArticleSummaryDto] })
  items!: ArticleSummaryDto[];

  @ApiProperty({ nullable: true, type: String })
  nextCursor!: string | null;
}
