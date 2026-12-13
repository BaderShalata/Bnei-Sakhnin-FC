import { ApiProperty } from '@nestjs/swagger';

/** Response models for memberships and season tickets. */

export class TierBenefitsViewDto {
  /** Rendered server-side — "×1.5" is the same fact in every language. */
  @ApiProperty() loyaltyMultiplier!: string;
  @ApiProperty() shopDiscountPercent!: number;
  @ApiProperty() ticketPriorityHours!: number;
  @ApiProperty() seasonTicket!: boolean;
}

export class TierViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() key!: string;
  @ApiProperty() name!: string;

  @ApiProperty({ nullable: true, type: String })
  description!: string | null;

  @ApiProperty() priceMinor!: number;
  @ApiProperty() currency!: string;
  @ApiProperty() durationDays!: number;

  @ApiProperty({ type: TierBenefitsViewDto })
  benefits!: TierBenefitsViewDto;
}

export class TierBenefitsDto {
  /** Hundredths. 150 is ×1.5. */
  @ApiProperty() loyaltyMultiplierBps!: number;
  @ApiProperty() shopDiscountPercent!: number;
  @ApiProperty() ticketPriorityHours!: number;
  @ApiProperty() allowsSeasonTicket!: boolean;
}

export class MembershipCardDto {
  @ApiProperty() cardNumber!: string;
  @ApiProperty() tierKey!: string;
  @ApiProperty() tierName!: string;
  @ApiProperty() status!: string;
  @ApiProperty() startsAt!: string;
  @ApiProperty() endsAt!: string;
  @ApiProperty() daysRemaining!: number;
  @ApiProperty() expiringSoon!: boolean;

  @ApiProperty({ type: TierBenefitsDto })
  benefits!: TierBenefitsDto;
}

export class MembershipCheckoutDto {
  @ApiProperty() orderId!: string;
  @ApiProperty() totalMinor!: number;
  @ApiProperty() currency!: string;
  @ApiProperty() redirectUrl!: string;
  @ApiProperty() status!: string;
}

export class SeasonTicketClaimDto {
  @ApiProperty() seasonTicketId!: string;

  /** How many fixtures were issued in this call — zero on a repeat is success, not failure. */
  @ApiProperty() issued!: number;
}
