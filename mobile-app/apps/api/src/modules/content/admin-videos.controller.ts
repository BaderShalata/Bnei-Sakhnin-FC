import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

import {
  CurrentUser,
  RequirePermissions,
  type AuthenticatedUser,
} from '@/shared/authz/authz.decorators';
import { PERMISSIONS } from '@/shared/authz/permissions';
import {
  AdminVideoDetailDto,
  AdminVideoIdDto,
  AdminVideoPageDto,
  AdminVideoStatusDto,
} from './admin-videos.responses';
import { AdminVideosService } from './admin-videos.service';

class VideoTranslationDto {
  @ApiProperty({ enum: ['ar', 'he', 'en'] })
  @IsIn(['ar', 'he', 'en'])
  locale!: string;

  @ApiProperty({ example: 'أهداف المباراة' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @ApiProperty({ required: false, nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string | null;
}

export class UpsertVideoDto {
  @ApiProperty({
    description: 'HTTPS address of an MP4 file, an HLS playlist or a YouTube video',
    example: 'https://cdn.example.com/highlights/derby.mp4',
  })
  @IsString()
  @MaxLength(2048)
  @Matches(/^https:\/\//, { message: 'The video address must start with https://' })
  sourceUrl!: string;

  @ApiProperty({
    required: false,
    nullable: true,
    type: Number,
    description:
      'Whole seconds, shown on the card before anything loads. Required for an MP4 file or an HLS playlist; null or absent for a YouTube video, whose length nothing can read from its link.',
  })
  // Whether one is needed depends on the link, which the service checks and explains.
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(24 * 60 * 60)
  durationSeconds?: number | null;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;

  @ApiProperty({
    required: false,
    nullable: true,
    type: String,
    description: 'A confirmed media asset. Null, blank or absent means no thumbnail.',
  })
  @IsOptional()
  // Blank is how a cleared form field arrives; it means "no picture", not a malformed id.
  @ValidateIf((_, value) => value !== '')
  @IsUUID('all')
  thumbnailImageId?: string | null;

  @ApiProperty({ type: [VideoTranslationDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(3)
  @ValidateNested({ each: true })
  @Type(() => VideoTranslationDto)
  translations!: VideoTranslationDto[];
}

class SetVideoStatusDto {
  @ApiProperty({ enum: ['draft', 'published'] })
  @IsIn(['draft', 'published'])
  status!: 'draft' | 'published';
}

/**
 * Videos for the Videos tab, from the editor's side.
 *
 * The same permissions as articles, deliberately: whoever writes the news is whoever posts
 * the highlights, and a fourth content permission would be one more thing to grant wrongly.
 */
@ApiTags('admin/videos')
@Controller({ path: 'admin/videos', version: '1' })
export class AdminVideosController {
  constructor(private readonly videos: AdminVideosService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.ARTICLE_READ)
  @ApiOperation({ summary: 'All videos, any status, most recently edited first' })
  @ApiOkResponse({ type: AdminVideoPageDto })
  list(
    @Query('limit') limit?: string,
    @Query('cursor') cursor?: string,
  ): Promise<AdminVideoPageDto> {
    return this.videos.list({
      limit: Math.min(Math.max(Math.trunc(Number(limit)) || 30, 1), 100),
      ...(cursor ? { cursor } : {}),
    });
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.ARTICLE_READ)
  @ApiOperation({ summary: 'One video with every translation' })
  @ApiOkResponse({ type: AdminVideoDetailDto })
  byId(@Param('id') id: string): Promise<AdminVideoDetailDto> {
    return this.videos.byId(id);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.ARTICLE_CREATE)
  @ApiOperation({ summary: 'Add a video', description: 'Created as a draft.' })
  @ApiCreatedResponse({ type: AdminVideoIdDto })
  create(
    @Body() dto: UpsertVideoDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AdminVideoIdDto> {
    return this.videos.create(dto, user.id);
  }

  @Put(':id')
  @RequirePermissions(PERMISSIONS.ARTICLE_UPDATE)
  @ApiOperation({
    summary: 'Edit a video',
    description: 'Replaced as a whole: a language or thumbnail left out is removed.',
  })
  @ApiOkResponse({ type: AdminVideoIdDto })
  update(
    @Param('id') id: string,
    @Body() dto: UpsertVideoDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AdminVideoIdDto> {
    return this.videos.update(id, dto, user.id);
  }

  @Patch(':id/status')
  @RequirePermissions(PERMISSIONS.ARTICLE_PUBLISH)
  @ApiOperation({
    summary: 'Publish or withdraw a video',
    description: 'The publish date is set on first publish and kept through a withdrawal.',
  })
  @ApiOkResponse({ type: AdminVideoStatusDto })
  setStatus(
    @Param('id') id: string,
    @Body() dto: SetVideoStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AdminVideoStatusDto> {
    return this.videos.setStatus(id, dto.status, user.id);
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.ARTICLE_DELETE)
  @ApiOperation({ summary: 'Delete a video outright' })
  @ApiOkResponse({ type: AdminVideoIdDto })
  remove(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AdminVideoIdDto> {
    return this.videos.remove(id, user.id);
  }
}
