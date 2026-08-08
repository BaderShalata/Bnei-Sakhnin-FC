import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Query,
  RawBodyRequest,
  Req,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { IsInt, IsUUID, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import type { Request } from 'express';

import { CurrentUser, Public, type AuthenticatedUser } from '@/shared/authz/authz.decorators';
import { AppError } from '@/shared/errors/error-codes';
import { isLocale, parseAcceptLanguage } from '../content/locale';
import { CheckoutService } from './checkout.service';
import { InventoryService } from './inventory.service';
import { TicketTokenService } from './ticket-token';
import { WalletPassProvider } from './wallet-pass.provider';
import {
  HoldCreatedDto,
  MyTicketDto,
  OrderViewDto,
  TicketAvailabilityDto,
} from './ticketing.responses';

class HoldDto {
  @ApiProperty()
  @IsUUID('all')
  ticketTypeId!: string;

  @ApiProperty({ example: 2 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  // A ceiling here as well as the per-type limit: the service knows what this type allows,
  // but an unbounded number reaches it as an unbounded query first.
  @Max(20)
  quantity!: number;
}

class CheckoutDto {
  @ApiProperty()
  @IsUUID('all')
  holdId!: string;
}

@ApiTags('tickets')
@Controller({ path: 'tickets', version: '1' })
export class TicketingController {
  constructor(
    private readonly inventory: InventoryService,
    private readonly checkout: CheckoutService,
    private readonly tokens: TicketTokenService,
    private readonly walletPasses: WalletPassProvider,
  ) {}

  @Get('availability/:matchId')
  @Public()
  @ApiOperation({
    summary: 'What is on sale for a fixture',
    description:
      'Availability discounts holds that have lapsed but not yet been swept, so a stalled ' +
      'worker cannot make a match look sold out.',
  })
  @ApiOkResponse({ type: [TicketAvailabilityDto] })
  availability(
    @Param('matchId') matchId: string,
    @Query('locale') locale?: string,
    @Headers('accept-language') accept?: string,
  ): Promise<TicketAvailabilityDto[]> {
    const resolved =
      locale && isLocale(locale) ? locale : (parseAcceptLanguage(accept)[0] ?? 'ar');
    return this.inventory.availability(matchId, resolved);
  }

  @Post('hold')
  @ApiOperation({
    summary: 'Claim tickets for ten minutes',
    description:
      'Returns the price computed from the catalogue. The client never sends an amount.',
  })
  @ApiCreatedResponse({ type: HoldCreatedDto })
  async hold(
    @Body() dto: HoldDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<HoldCreatedDto> {
    const held = await this.inventory.hold(dto.ticketTypeId, dto.quantity, user.id);
    // ISO at the boundary, like every other timestamp this API serves.
    return { ...held, expiresAt: held.expiresAt.toISOString() };
  }

  @Post('checkout')
  @ApiOperation({
    summary: 'Start payment for a hold',
    description:
      'Requires an Idempotency-Key header. A replay returns the original order rather than ' +
      'creating a second one — double-tapping "pay" on a slow connection is the ordinary case.',
  })
  @ApiCreatedResponse({ type: OrderViewDto })
  startCheckout(
    @Body() dto: CheckoutDto,
    @CurrentUser() user: AuthenticatedUser,
    @Headers('idempotency-key') idempotencyKey?: string,
  ): Promise<OrderViewDto> {
    if (!idempotencyKey) {
      throw AppError.validation('An Idempotency-Key header is required for checkout.');
    }
    return this.checkout.checkout(dto.holdId, user.id, idempotencyKey);
  }

  @Post('webhook')
  @Public()
  @ApiOperation({
    summary: 'Payment provider callback',
    description:
      'Public because the provider has no session, and safe because the signature is ' +
      'verified before the body is parsed. This — not the client’s redirect — is what ' +
      'sells the tickets.',
  })
  webhook(
    @Req() request: RawBodyRequest<Request>,
    @Headers('x-signature') signature?: string,
  ) {
    // The raw body, not the parsed one: a signature is over bytes, and re-serialising a
    // parsed object will not reproduce them.
    const raw = request.rawBody?.toString('utf8');
    if (!raw || !signature) throw AppError.forbidden('Invalid webhook signature');
    return this.checkout.handleWebhook(raw, signature);
  }

  @Get('mine')
  @ApiOperation({
    summary: 'The caller’s tickets, with a QR token for each',
    description:
      'The token is minted per request and short-lived. A screenshot taken on the way to ' +
      'the ground still works; one posted online last week does not.',
  })
  @ApiOkResponse({ type: [MyTicketDto] })
  myTickets(@CurrentUser() user: AuthenticatedUser): Promise<MyTicketDto[]> {
    return this.checkout.ticketsFor(user.id, this.tokens);
  }

  @Get('mine/:id/wallet-pass')
  @ApiOperation({
    summary: 'A wallet pass for one of the caller’s tickets',
    description:
      'Answers 503 until the club completes pass signing setup — the Apple certificate ' +
      'and Google issuer account are external dependencies with lead times, and this ' +
      'endpoint refusing honestly is the part that can exist before they arrive. ' +
      'Ownership is checked before availability, so somebody else’s ticket id answers ' +
      '404 and learns nothing.',
  })
  async walletPass(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query('platform') platform?: string,
  ) {
    const ticket = await this.checkout.describeTicketForPass(id, user.id);

    if (platform === 'google') {
      return this.walletPasses.google(ticket);
    }
    // Apple returns a file; when a real signer exists this becomes a streamed .pkpass.
    return this.walletPasses.apple(ticket);
  }

  @Get('orders/:id')
  @ApiOperation({ summary: 'One of the caller’s own orders' })
  @ApiOkResponse({ type: OrderViewDto })
  async order(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OrderViewDto> {
    const order = await this.checkout.describe(id);
    // Ownership checked here rather than in the query, so a missing order and somebody
    // else's order are the same answer.
    const owned = await this.checkout.ownsOrder(id, user.id);
    if (!owned) throw AppError.notFound('Order');
    return order;
  }
}
