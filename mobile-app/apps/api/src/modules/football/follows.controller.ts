import { Controller, Delete, Get, Headers, Param, Post, Query } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiProperty,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { CurrentUser, type AuthenticatedUser } from '@/shared/authz/authz.decorators';
import { isLocale, parseAcceptLanguage } from '../content/locale';
import {
  DETAILED_POSITION_PROPERTY,
  KIT_PHOTO_DESCRIPTION,
  PhotoDto,
} from './football.responses';
import { FollowsService } from './follows.service';

/**
 * Ownership is the control throughout: the user id comes from the verified token, never
 * from the request. There is no permission that would add anything, and a `userId`
 * parameter here would be an authorisation bypass.
 */
export class FollowedPlayerDto {
  @ApiProperty() slug!: string;
  @ApiProperty() fullName!: string;
  @ApiProperty() shortName!: string;

  @ApiProperty({ nullable: true, type: Number })
  squadNumber!: number | null;

  @ApiProperty() position!: string;

  @ApiProperty(DETAILED_POSITION_PROPERTY)
  detailedPosition!: string | null;

  @ApiProperty({ nullable: true, type: PhotoDto })
  photo!: PhotoDto | null;

  @ApiProperty({ description: KIT_PHOTO_DESCRIPTION })
  kitPhoto!: boolean;

  @ApiProperty() appearances!: number;
  @ApiProperty() goals!: number;
  @ApiProperty() assists!: number;

  @ApiProperty() locale!: string;
  @ApiProperty() isFallbackLocale!: boolean;
}

export class FollowStatusDto {
  @ApiProperty() following!: boolean;
}

@ApiTags('me')
@Controller({ path: 'me/following', version: '1' })
export class FollowsController {
  constructor(private readonly follows: FollowsService) {}

  @Get('players')
  @ApiOperation({ summary: 'Players the caller follows' })
  @ApiOkResponse({ type: [FollowedPlayerDto] })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('locale') locale?: string,
    @Headers('accept-language') accept?: string,
  ): Promise<FollowedPlayerDto[]> {
    const resolved =
      locale && isLocale(locale) ? locale : (parseAcceptLanguage(accept)[0] ?? 'ar');
    return this.follows.list(user.id, resolved);
  }

  @Get('players/:slug')
  @ApiOperation({ summary: 'Whether the caller follows this player' })
  @ApiOkResponse({ type: FollowStatusDto })
  async status(
    @Param('slug') slug: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<FollowStatusDto> {
    return { following: await this.follows.isFollowing(user.id, slug) };
  }

  @Post('players/:slug')
  @ApiOperation({
    summary: 'Follow a player',
    description: 'Idempotent — a double-tap on a slow connection is normal, not an error.',
  })
  @ApiCreatedResponse({ type: FollowStatusDto })
  follow(
    @Param('slug') slug: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<FollowStatusDto> {
    return this.follows.follow(user.id, slug);
  }

  @Delete('players/:slug')
  @ApiOperation({ summary: 'Stop following a player', description: 'Also idempotent.' })
  @ApiOkResponse({ type: FollowStatusDto })
  unfollow(
    @Param('slug') slug: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<FollowStatusDto> {
    return this.follows.unfollow(user.id, slug);
  }
}
