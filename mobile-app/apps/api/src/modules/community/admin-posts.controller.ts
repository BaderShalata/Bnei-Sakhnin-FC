import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

import {
  CurrentUser,
  RequirePermissions,
  type AuthenticatedUser,
} from '@/shared/authz/authz.decorators';
import { PERMISSIONS } from '@/shared/authz/permissions';
import { OkDto } from '@/shared/http/ok.dto';
import { AdminPostPageDto, AdminPostRowDto } from './admin-posts.responses';
import { AdminPostsService } from './admin-posts.service';

class CreateOfficialPostDto {
  @ApiProperty({ example: 'Matchday! See you all at Doha Stadium tonight.' })
  @IsString()
  @MinLength(1, { message: 'Write something first.' })
  @MaxLength(2000, { message: 'A post can be at most 2000 characters.' })
  body!: string;

  @ApiProperty({
    required: false,
    nullable: true,
    type: String,
    description: 'A confirmed media asset. Null, blank or absent means no photo.',
  })
  @IsOptional()
  // Blank is how a cleared form field arrives; it means "no photo", not a malformed id.
  @ValidateIf((_, value) => value !== '')
  @IsUUID('all', { message: 'The photo is not a valid upload.' })
  imageAssetId?: string | null;

  @ApiProperty({ required: false, description: 'Keep it at the top of the fan page.' })
  @IsOptional()
  @IsBoolean()
  pinned?: boolean;
}

class UpdateOfficialPostDto {
  @ApiProperty()
  @IsString()
  @MinLength(1, { message: 'Write something first.' })
  @MaxLength(2000, { message: 'A post can be at most 2000 characters.' })
  body!: string;

  @ApiProperty({
    required: false,
    nullable: true,
    type: String,
    description: 'Null, blank or absent removes the photo.',
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== '')
  @IsUUID('all', { message: 'The photo is not a valid upload.' })
  imageAssetId?: string | null;

  @ApiProperty()
  @IsBoolean()
  pinned!: boolean;
}

/**
 * The club's own posts on the fan page.
 *
 * Under the article permissions, not the moderation ones: speaking publicly for the club is
 * what the content team does, and a moderator's job is the supporters' posts. None of these
 * routes looks at the community flags — the club can prepare the page before it opens.
 */
@ApiTags('admin/community')
@Controller({ path: 'admin/community/posts', version: '1' })
export class AdminPostsController {
  constructor(private readonly posts: AdminPostsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.ARTICLE_PUBLISH)
  @ApiOperation({
    summary: "The club's posts on the fan page",
    description:
      'Pinned first, then newest — the order supporters see. Also says whether the page is open.',
  })
  @ApiOkResponse({ type: AdminPostPageDto })
  list(
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
  ): Promise<AdminPostPageDto> {
    return this.posts.list({
      limit: Math.min(Math.max(Math.trunc(Number(limit)) || 30, 1), 100),
      ...(cursor ? { cursor } : {}),
    });
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.ARTICLE_PUBLISH)
  @ApiOperation({ summary: "One of the club's posts" })
  @ApiOkResponse({ type: AdminPostRowDto })
  byId(@Param('id') id: string): Promise<AdminPostRowDto> {
    return this.posts.byId(id);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.ARTICLE_PUBLISH)
  @ApiOperation({
    summary: 'Post on the fan page as the club',
    description: 'Shown with the Club badge. Live as soon as supporters can see the page.',
  })
  @ApiCreatedResponse({ type: AdminPostRowDto })
  create(
    @Body() dto: CreateOfficialPostDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AdminPostRowDto> {
    return this.posts.create(dto, user.id);
  }

  @Put(':id')
  @RequirePermissions(PERMISSIONS.ARTICLE_PUBLISH)
  @ApiOperation({
    summary: "Edit one of the club's posts",
    description: 'Replaced as a whole: no photo means no photo.',
  })
  @ApiOkResponse({ type: AdminPostRowDto })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateOfficialPostDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AdminPostRowDto> {
    return this.posts.update(id, dto, user.id);
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.ARTICLE_PUBLISH)
  @ApiOperation({ summary: "Delete one of the club's posts" })
  @ApiOkResponse({ type: OkDto })
  remove(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser): Promise<OkDto> {
    return this.posts.remove(id, user.id);
  }
}
