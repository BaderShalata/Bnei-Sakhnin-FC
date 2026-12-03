import { Controller, Get, Headers, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

import { Public } from '@/shared/authz/authz.decorators';
import { isLocale, parseAcceptLanguage } from './locale';
import { VideoDto, VideoPageDto } from './videos.responses';
import { VideosService } from './videos.service';

class ListVideosQuery {
  @IsOptional()
  @IsString()
  locale?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  // Capped so a client cannot ask for the entire archive in one request.
  @Max(50)
  limit?: number;

  @IsOptional()
  @IsString()
  cursor?: string;
}

/**
 * The club's videos. Public, like the news: a casual supporter is exactly who a highlight
 * is for, and a sign-in wall in front of one loses them.
 */
@ApiTags('videos')
@Controller({ path: 'videos', version: '1' })
export class VideosController {
  constructor(private readonly videos: VideosService) {}

  /** Explicit query parameter → Accept-Language → Arabic, as for the articles. */
  private resolveLocale(
    explicit: string | undefined,
    acceptLanguage: string | undefined,
  ): string {
    if (explicit && isLocale(explicit)) return explicit;
    return parseAcceptLanguage(acceptLanguage)[0] ?? 'ar';
  }

  @Get()
  @Public()
  @ApiOperation({
    summary: 'Published videos, newest first',
    description:
      'Cursor-paginated, like the articles: a video published mid-scroll must not ' +
      'repeat one the supporter has already passed.',
  })
  @ApiOkResponse({ type: VideoPageDto })
  async list(
    @Query() query: ListVideosQuery,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<VideoPageDto> {
    return this.videos.list({
      locale: this.resolveLocale(query.locale, acceptLanguage),
      limit: query.limit ?? 20,
      ...(query.cursor ? { cursor: query.cursor } : {}),
    });
  }

  @Get(':id')
  @Public()
  @ApiOperation({ summary: 'A single published video' })
  @ApiOkResponse({ type: VideoDto })
  async byId(
    @Param('id') id: string,
    @Query('locale') locale?: string,
    @Headers('accept-language') acceptLanguage?: string,
  ): Promise<VideoDto> {
    return this.videos.byId(id, this.resolveLocale(locale, acceptLanguage));
  }
}
