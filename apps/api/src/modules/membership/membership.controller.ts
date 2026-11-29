import { Body, Controller, Get, Headers, Post, Query } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { IsIn, IsUUID } from 'class-validator';

import { CurrentUser, Public, type AuthenticatedUser } from '@/shared/authz/authz.decorators';
import { AppError } from '@/shared/errors/error-codes';
import { isLocale, parseAcceptLanguage } from '../content/locale';
import { MembershipService } from './membership.service';
import {
  MembershipCardDto,
  MembershipCheckoutDto,
  SeasonTicketClaimDto,
  TierViewDto,
} from './membership.responses';
import { MembershipCheckoutService } from './membership-checkout.service';

class JoinDto {
  @ApiProperty()
  @IsUUID('all')
  tierId!: string;
}

class SeasonTicketDto {
  @ApiProperty({ example: 'seated' })
  @IsIn(['standing', 'seated'])
  ticketTypeKey!: 'standing' | 'seated';
}

/**
 * Membership.
 *
 * The tiers are public, because the price of joining is the first thing somebody deciding
 * whether to join wants to see, and putting it behind a sign-in loses exactly the person the
 * page exists for.
 */
@ApiTags('membership')
@Controller({ path: 'membership', version: '1' })
export class MembershipController {
  constructor(
    private readonly membership: MembershipService,
    private readonly checkout: MembershipCheckoutService,
  ) {}

  private locale(locale?: string, accept?: string): string {
    return locale && isLocale(locale) ? locale : (parseAcceptLanguage(accept)[0] ?? 'ar');
  }

  @Get('tiers')
  @Public()
  @ApiOperation({
    summary: 'What a supporter can join, and what each tier is worth',
    description:
      'The benefits are enforced, not printed: the loyalty multiplier is applied at the ' +
      'ledger, the shop discount at checkout, and the priority window when a hold is taken.',
  })
  @ApiOkResponse({ type: [TierViewDto] })
  tiers(
    @Query('locale') locale?: string,
    @Headers('accept-language') accept?: string,
  ): Promise<TierViewDto[]> {
    return this.membership.tiers(this.locale(locale, accept));
  }

  @Get('me')
  @ApiOperation({
    summary: 'The caller’s membership card',
    description: 'Null when they are not a member — that is an answer, not an error.',
  })
  @ApiOkResponse({
    type: MembershipCardDto,
    description: 'Null for a non-member — an answer, not an error',
  })
  card(
    @CurrentUser() user: AuthenticatedUser,
    @Query('locale') locale?: string,
    @Headers('accept-language') accept?: string,
  ): Promise<MembershipCardDto | null> {
    return this.membership.card(user.id, this.locale(locale, accept));
  }

  @Post('join')
  @ApiOperation({
    summary: 'Buy or renew a membership',
    description:
      'Requires an Idempotency-Key header. Renewing extends from the current end date rather ' +
      'than from today, so renewing early does not throw away the time already paid for.',
  })
  @ApiCreatedResponse({ type: MembershipCheckoutDto })
  join(
    @Body() dto: JoinDto,
    @CurrentUser() user: AuthenticatedUser,
    @Headers('idempotency-key') idempotencyKey?: string,
  ): Promise<MembershipCheckoutDto> {
    if (!idempotencyKey) {
      throw AppError.validation('An Idempotency-Key header is required for checkout.');
    }
    return this.checkout.checkout(user.id, dto.tierId, idempotencyKey);
  }

  @Post('season-ticket')
  @ApiOperation({
    summary: 'Claim the season ticket a membership includes',
    description:
      'Issues an ordinary ticket for every remaining home fixture, so the gate, the scanner ' +
      'and the offline manifest all work on it with no special case. Safe to call again — ' +
      'fixtures added later are picked up without re-issuing what already exists.',
  })
  @ApiCreatedResponse({ type: SeasonTicketClaimDto })
  seasonTicket(
    @Body() dto: SeasonTicketDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<SeasonTicketClaimDto> {
    return this.checkout.claimSeasonTicket(user.id, dto.ticketTypeKey);
  }
}
