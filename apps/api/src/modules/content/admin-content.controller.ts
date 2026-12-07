import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

import {
  CurrentUser,
  RequirePermissions,
  type AuthenticatedUser,
} from '@/shared/authz/authz.decorators';
import { PERMISSIONS } from '@/shared/authz/permissions';
import { OkDto } from '@/shared/http/ok.dto';
import {
  AdminArticleDetailDto,
  AdminArticlePageDto,
  AdminCategoryDto,
} from './admin-content.responses';
import { AdminContentService } from './admin-content.service';

class TranslationDto {
  @IsIn(['ar', 'he', 'en'])
  locale!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  summary?: string;

  // Title is capped at 200 and summary at 400; the body had no bound at all, so the only
  // limit was whatever the body parser happened to allow — an accident rather than a
  // decision. Forty thousand characters is around seven thousand words, far longer than
  // any club article, and exceeding it now names the field instead of failing as a
  // parser error.
  @IsString()
  @MinLength(1)
  @MaxLength(40_000)
  body!: string;
}

class UpsertArticleDto {
  // Lowercase, hyphenated, no leading or trailing hyphen. Slugs appear in URLs and are
  // permanent in practice once shared, so they are constrained rather than sanitised.
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'Slug must be lowercase words separated by single hyphens',
  })
  @MaxLength(140)
  slug!: string;

  @IsOptional()
  @IsString()
  categorySlug?: string;

  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;

  /** A confirmed media asset. Unconfirmed assets are refused by the service. */
  @IsOptional()
  @IsString()
  coverImageId?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TranslationDto)
  translations!: TranslationDto[];
}

class UpdateArticleDto extends UpsertArticleDto {
  /** The version the editor loaded. Rejected if the row has moved on since. */
  @IsInt()
  @Min(1)
  version!: number;
}

class SetStatusDto {
  @IsIn(['draft', 'scheduled', 'published', 'archived'])
  status!: 'draft' | 'scheduled' | 'published' | 'archived';

  /** Required when scheduling, and must be in the future. */
  @IsOptional()
  @IsString()
  publishAt?: string;
}

@ApiTags('admin/content')
@Controller({ path: 'admin/content', version: '1' })
export class AdminContentController {
  constructor(private readonly content: AdminContentService) {}

  @Get('categories')
  @RequirePermissions(PERMISSIONS.ARTICLE_READ)
  @ApiOperation({ summary: 'Categories available to assign' })
  @ApiOkResponse({ type: [AdminCategoryDto] })
  categories(): Promise<AdminCategoryDto[]> {
    return this.content.categories();
  }

  @Get('articles')
  @RequirePermissions(PERMISSIONS.ARTICLE_READ)
  @ApiOperation({ summary: 'All articles, any status — the editorial view' })
  @ApiOkResponse({ type: AdminArticlePageDto })
  list(
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
    @Query('status') status?: string,
  ): Promise<AdminArticlePageDto> {
    return this.content.list({
      limit: Math.min(Number(limit) || 30, 100),
      ...(cursor ? { cursor } : {}),
      ...(status ? { status } : {}),
    });
  }

  @Get('articles/:id')
  @RequirePermissions(PERMISSIONS.ARTICLE_READ)
  @ApiOperation({ summary: 'One article with every translation' })
  @ApiOkResponse({ type: AdminArticleDetailDto })
  byId(@Param('id') id: string): Promise<AdminArticleDetailDto> {
    return this.content.byId(id);
  }

  @Post('articles')
  @RequirePermissions(PERMISSIONS.ARTICLE_CREATE)
  @ApiOperation({ summary: 'Create a draft' })
  @ApiCreatedResponse({ type: AdminArticleDetailDto })
  create(
    @Body() dto: UpsertArticleDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AdminArticleDetailDto> {
    return this.content.create(dto, user.id);
  }

  @Put('articles/:id')
  @RequirePermissions(PERMISSIONS.ARTICLE_UPDATE)
  @ApiOperation({
    summary: 'Update an article',
    description:
      'Optimistically locked. A stale version is rejected with CONFLICT rather than ' +
      'silently overwriting another editor.',
  })
  @ApiOkResponse({ type: AdminArticleDetailDto })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateArticleDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AdminArticleDetailDto> {
    return this.content.update(id, dto.version, dto, user.id);
  }

  @Patch('articles/:id/status')
  // Publishing is a separate permission from editing on purpose: writing an article and
  // deciding it goes live are different responsibilities.
  @RequirePermissions(PERMISSIONS.ARTICLE_PUBLISH)
  @ApiOperation({
    summary: 'Publish, schedule, unpublish, or archive',
    description:
      'Scheduling needs a future publishAt. The article stays invisible until then ' +
      'regardless of status, because the public query gates on published_at <= now().',
  })
  @ApiOkResponse({ type: AdminArticleDetailDto })
  setStatus(
    @Param('id') id: string,
    @Body() dto: SetStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AdminArticleDetailDto> {
    return this.content.setStatus(id, dto.status, user.id, dto.publishAt);
  }

  @Delete('articles/:id')
  // Its own permission: archiving takes an article down, deleting removes it from every
  // list, and a content editor who may publish is not thereby trusted to delete.
  @RequirePermissions(PERMISSIONS.ARTICLE_DELETE)
  @ApiOperation({
    summary: 'Delete an article',
    description:
      'Gone from the editorial view, the public feed, its page and search. Kept as a row ' +
      '(deleted_at) so the audit log still points at something, and nothing that linked to ' +
      'it turns into a broken reference.',
  })
  @ApiOkResponse({ type: OkDto })
  remove(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser): Promise<OkDto> {
    return this.content.remove(id, user.id);
  }
}
