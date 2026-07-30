import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

import { CurrentUser, Public, type AuthenticatedUser } from '@/shared/authz/authz.decorators';
import { LoyaltyService } from './loyalty.service';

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
  async me(@CurrentUser() user: AuthenticatedUser) {
    const [balance, history] = await Promise.all([
      this.loyalty.balance(user.id),
      this.loyalty.history(user.id),
    ]);
    return { balance, history };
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
  leaderboard(
    @Query() query: LeaderboardQuery,
    @CurrentUser() user: AuthenticatedUser | undefined,
  ) {
    return this.loyalty.leaderboard(user?.id ?? null, query.limit ?? 20, query.offset ?? 0);
  }
}
