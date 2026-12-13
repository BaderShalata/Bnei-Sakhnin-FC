import { Controller, Get, Headers, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

import { Public } from '@/shared/authz/authz.decorators';
import { ContentService } from './content.service';
import { ArticleDetailDto, ArticlePageDto } from './content.responses';
import { isLocale, parseAcceptLanguage } from './locale';

class ListArticlesQuery {
  @ApiPropertyOptional({ enum: ['ar', 'he', 'en'] })
  @IsOptional()
  @IsString()
  locale?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 50, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  // Capped so a client cannot ask for the entire archive in one request.
  @Max(50)
  limit?: number;

  @ApiPropertyOptional({ description: 'The nextCursor of the previous page' })
  @IsOptional()
  @IsString()
  cursor?: string;

  @ApiPropertyOptional({
    description: 'Only this category, by slug',
    example: 'sakhnin-junior',
  })
  @IsOptional()
  @IsString()
  category?: string;

  /**
   * A category to leave out. The app's main News list passes `sakhnin-junior`, whose
   * articles have their own page; articles with no category are always kept.
   */
  @ApiPropertyOptional({
    description: 'Leave this category out, by slug. Articles with no category are kept.',
    example: 'sakhnin-junior',
  })
  @IsOptional()
  @IsString()
  excludeCategory?: string;
}

@ApiTags('content')
@Controller({ path: 'content', version: '1' })
export class ContentController {
  constructor(private readonly content: ContentService) {}

  /**
   * Locale resolution: explicit query parameter → Accept-Language → Arabic
   * (ARCHITECTURE.md §8.3). Arabic is the default because it is the club's primary
   * language, not because it is first alphabetically.
   */
  private resolveLocale(
    explicit: string | undefined,
    acceptLanguage: string | undefined,
  ): string {
    if (explicit && isLocale(explicit)) return explicit;
    return parseAcceptLanguage(acceptLanguage)[0] ?? 'ar';
  }

  @Get('articles')
  @Public()
  @ApiOperation({
    summary: 'Published articles, newest first',
    description:
      'Cursor-paginated. Offset pagination would show duplicates when an article is ' +
      'published mid-scroll, which on match day is the normal case.',
  })
  @ApiOkResponse({ type: ArticlePageDto })
  async list(
    @Query() query: ListArticlesQuery,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<ArticlePageDto> {
    return this.content.list({
      locale: this.resolveLocale(query.locale, acceptLanguage),
      limit: query.limit ?? 20,
      ...(query.cursor ? { cursor: query.cursor } : {}),
      ...(query.category ? { categorySlug: query.category } : {}),
      ...(query.excludeCategory ? { excludeCategorySlug: query.excludeCategory } : {}),
    });
  }

  @Get('articles/:slug')
  @Public()
  @ApiOperation({ summary: 'A single published article' })
  @ApiOkResponse({ type: ArticleDetailDto })
  async bySlug(
    @Param('slug') slug: string,
    @Query('locale') locale?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<ArticleDetailDto> {
    return this.content.bySlug(slug, this.resolveLocale(locale, acceptLanguage));
  }
}
