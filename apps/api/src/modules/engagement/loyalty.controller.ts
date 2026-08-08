import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

import { CurrentUser, Public, type AuthenticatedUser } from '@/shared/authz/authz.decorators';
import { LoyaltyService } from './loyalty.service';
import { LeaderboardDto, LoyaltyMeDto } from './engagement.responses';

class LeaderboardQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}

@ApiTags('loyalty')
@Controller({ path: 'loyalty', version: '1' })
export class LoyaltyController {
  constructor(private readonly loyalty: LoyaltyService) {}

  @Get('me')
  @ApiOperation({ summary: 'The caller’s balance and recent movements' })
  @ApiOkResponse({ type: LoyaltyMeDto })
  async me(@CurrentUser() user: AuthenticatedUser): Promise<LoyaltyMeDto> {
    const [balance, history] = await Promise.all([
      this.loyalty.balance(user.id),
      this.loyalty.history(user.id),
    ]);
    return {
      balance,
      // ISO strings at the boundary, like every other timestamp this API serves.
      history: history.map((t) => ({ ...t, createdAt: t.createdAt.toISOString() })),
    };
  }

  @Get('leaderboard')
  @Public()
  @ApiOperation({
    summary: 'The leaderboard, and the caller’s own rank',
    description:
      'The rank is counted rather than found on the page: someone in 4,000th place is not ' +
      'on the first page, and a leaderboard that cannot say where they stand is one they ' +
      'stop opening.',
  })
  @ApiOkResponse({ type: LeaderboardDto })
  leaderboard(
    @Query() query: LeaderboardQuery,
    @CurrentUser() user: AuthenticatedUser | undefined,
  ): Promise<LeaderboardDto> {
    return this.loyalty.leaderboard(user?.id ?? null, query.limit ?? 20, query.offset ?? 0);
  }
}
