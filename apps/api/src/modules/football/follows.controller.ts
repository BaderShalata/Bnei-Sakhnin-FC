import { Controller, Delete, Get, Headers, Param, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentUser, type AuthenticatedUser } from '@/shared/authz/authz.decorators';
import { isLocale, parseAcceptLanguage } from '../content/locale';
import { FollowsService } from './follows.service';

/**
 * Ownership is the control throughout: the user id comes from the verified token, never
 * from the request. There is no permission that would add anything, and a `userId`
 * parameter here would be an authorisation bypass.
 */
@ApiTags('me')
@Controller({ path: 'me/following', version: '1' })
export class FollowsController {
  constructor(private readonly follows: FollowsService) {}

  @Get('players')
  @ApiOperation({ summary: 'Players the caller follows' })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('locale') locale?: string,
    @Headers('accept-language') accept?: string,
  ) {
    const resolved =
      locale && isLocale(locale) ? locale : (parseAcceptLanguage(accept)[0] ?? 'ar');
    return this.follows.list(user.id, resolved);
  }

  @Get('players/:slug')
  @ApiOperation({ summary: 'Whether the caller follows this player' })
  async status(@Param('slug') slug: string, @CurrentUser() user: AuthenticatedUser) {
    return { following: await this.follows.isFollowing(user.id, slug) };
  }

  @Post('players/:slug')
  @ApiOperation({
    summary: 'Follow a player',
    description: 'Idempotent — a double-tap on a slow connection is normal, not an error.',
  })
  follow(@Param('slug') slug: string, @CurrentUser() user: AuthenticatedUser) {
    return this.follows.follow(user.id, slug);
  }

  @Delete('players/:slug')
  @ApiOperation({ summary: 'Stop following a player', description: 'Also idempotent.' })
  unfollow(@Param('slug') slug: string, @CurrentUser() user: AuthenticatedUser) {
    return this.follows.unfollow(user.id, slug);
  }
}
