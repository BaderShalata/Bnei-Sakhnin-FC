import { ApiProperty } from '@nestjs/swagger';

/**
 * Response models for the supporter side of ticketing.
 *
 * Two routes stay deliberately unmodelled: the payment webhook (provider-facing, its
 * shape belongs to the provider contract) and the wallet pass (a file endpoint — a
 * .pkpass is not JSON, and pretending otherwise would put a lie in the schema).
 */

export class TicketAvailabilityDto {
  @ApiProperty() id!: string;
  @ApiProperty() key!: string;
  @ApiProperty() name!: string;
  @ApiProperty() priceMinor!: number;
  @ApiProperty() currency!: string;

  /** Discounts lapsed-but-unswept holds, so a stalled worker cannot fake a sellout. */
  @ApiProperty() available!: number;

  @ApiProperty() maxPerUser!: number;
  @ApiProperty() onSale!: boolean;
  @ApiProperty() salesCloseAt!: string;
}

export class HoldCreatedDto {
  @ApiProperty() holdId!: string;
  @ApiProperty() expiresAt!: string;

  /** Priced from the locked row. The client never sends an amount. */
  @ApiProperty() totalMinor!: number;
}

export class OrderViewDto {
  @ApiProperty() orderId!: string;
  @ApiProperty() status!: string;
  @ApiProperty() totalMinor!: number;
  @ApiProperty() currency!: string;

  /** A count, not the tickets themselves — those come from /tickets/mine with tokens. */
  @ApiProperty() tickets!: number;

  @ApiProperty({ nullable: true, type: String })
  redirectUrl!: string | null;
}

export class MyTicketDto {
  @ApiProperty() id!: string;
  @ApiProperty() typeName!: string;
  @ApiProperty() matchId!: string;
  @ApiProperty() kickoffAt!: string;

  /** Minted per request and short-lived — a screenshot from last week opens nothing. */
  @ApiProperty() token!: string;
  @ApiProperty() tokenExpiresAt!: string;
}
