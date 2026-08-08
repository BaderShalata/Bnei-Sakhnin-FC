import { Body, Controller, Get, Headers, Param, Post, Query } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PollDto } from './engagement.responses';
import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsUUID } from 'class-validator';

import { CurrentUser, Public, type AuthenticatedUser } from '@/shared/authz/authz.decorators';
import { isLocale, parseAcceptLanguage } from '../content/locale';
import { PollsService } from './polls.service';

class VoteDto {
  @ApiProperty({
    description:
      'Every option being chosen, in one request. A multi-select poll is one decision.',
    example: ['019faf00-0000-7000-8000-000000000001'],
  })
  @IsArray()
  @ArrayNotEmpty({ message: 'Choose an option' })
  // A cap here as well as in the service: the service knows what this poll allows, but an
  // unbounded array reaches it as an unbounded query first.
  @ArrayMaxSize(20)
  // 'all', not '4'. This project issues UUIDv7 — time-sortable, and the version nibble is
  // 7 — so a v4-only validator rejects every id the API has ever handed out. It did:
  // the vote endpoint refused every real option until this was caught against the running
  // API, and a typecheck could never have shown it.
  @IsUUID('all', { each: true, message: 'That is not a valid option' })
  optionIds!: string[];
}

/**
 * Polls, including Man of the Match.
 *
 * Reading is public — a supporter browsing before signing in should see what the club is
 * asking. Voting is not, and the identity comes from the verified token: a `userId` in the
 * body would let anyone vote as anyone.
 */
@ApiTags('polls')
@Controller({ path: 'polls', version: '1' })
export class PollsController {
  constructor(private readonly polls: PollsService) {}

  @Get()
  @Public()
  @ApiOperation({ summary: 'Polls open now, and recently closed ones with their results' })
  @ApiOkResponse({ type: [PollDto] })
  list(
    @CurrentUser() user: AuthenticatedUser | undefined,
    @Query('locale') locale?: string,
    @Headers('accept-language') accept?: string,
  ): Promise<PollDto[]> {
    return this.polls.list(this.locale(locale, accept), user?.id ?? null);
  }

  @Get(':id')
  @Public()
  @ApiOperation({ summary: 'One poll' })
  @ApiOkResponse({ type: PollDto })
  byId(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser | undefined,
    @Query('locale') locale?: string,
    @Headers('accept-language') accept?: string,
  ): Promise<PollDto> {
    return this.polls.byId(id, this.locale(locale, accept), user?.id ?? null);
  }

  @Post(':id/vote')
  @ApiOperation({
    summary: 'Cast a vote',
    description:
      'One vote per supporter, enforced by a unique index rather than a check — two ' +
      'requests arriving together is the normal case seconds after a final whistle. ' +
      'Returns the poll with results now visible to this voter.',
  })
  @ApiCreatedResponse({ type: PollDto })
  vote(
    @Param('id') id: string,
    @Body() dto: VoteDto,
    @CurrentUser() user: AuthenticatedUser,
    @Query('locale') locale?: string,
    @Headers('accept-language') accept?: string,
  ): Promise<PollDto> {
    return this.polls.vote(id, dto.optionIds, user.id, this.locale(locale, accept));
  }

  private locale(explicit?: string, accept?: string): string {
    return explicit && isLocale(explicit)
      ? explicit
      : (parseAcceptLanguage(accept)[0] ?? 'ar');
  }
}
