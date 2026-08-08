import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

import {
  CurrentUser,
  RequirePermissions,
  type AuthenticatedUser,
} from '@/shared/authz/authz.decorators';
import { PERMISSIONS } from '@/shared/authz/permissions';
import { RefundService } from './refund.service';

export class RefundableLineDto {
  @ApiProperty() quantity!: number;
  @ApiProperty() what!: string;
}

export class RefundableOrderDto {
  @ApiProperty() id!: string;
  @ApiProperty() placedAt!: string;
  @ApiProperty() totalMinor!: number;
  @ApiProperty() currency!: string;
  @ApiProperty() buyer!: string;
  @ApiProperty() ticketsUsed!: number;

  @ApiProperty({ type: [RefundableLineDto] })
  lines!: RefundableLineDto[];
}

export class RefundOutcomeDto {
  @ApiProperty() orderId!: string;
  @ApiProperty() amountMinor!: number;
  @ApiProperty() ticketsVoided!: number;
  @ApiProperty() stockReturned!: number;
  @ApiProperty() membershipCancelled!: boolean;
}

class RefundDto {
  @ApiProperty({ description: 'Required. It is the line an accountant reads later.' })
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  reason!: string;
}

/**
 * Refunds.
 *
 * One endpoint for all three kinds of order — tickets, merchandise, membership — because a
 * refund is the same decision every time: give the money back and undo what it bought. Three
 * endpoints would be three places to forget one of the undos.
 */
@ApiTags('admin')
@Controller({ path: 'admin/refunds', version: '1' })
export class AdminRefundController {
  constructor(private readonly refunds: RefundService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.ORDER_READ)
  @ApiOperation({
    summary: 'Paid orders that could be refunded',
    description:
      'Shows how many tickets on each order have already been used at a gate, because a ' +
      'refund after somebody has walked through a turnstile is a different conversation.',
  })
  @ApiOkResponse({ type: [RefundableOrderDto] })
  list(@Query('limit') limit?: number): Promise<RefundableOrderDto[]> {
    return this.refunds.refundable(limit ? Number(limit) : undefined);
  }

  @Post(':orderId')
  @RequirePermissions(PERMISSIONS.ORDER_REFUND)
  @ApiOperation({
    summary: 'Refund an order',
    description:
      'Voids the tickets so the gate refuses them, returns merchandise to the shelf through ' +
      'the stock ledger, and cancels a membership. All in one transaction: a refund that ' +
      'voided the tickets and then failed to return the stock would cost the club twice.',
  })
  @ApiCreatedResponse({ type: RefundOutcomeDto })
  refund(
    @Param('orderId') orderId: string,
    @Body() dto: RefundDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<RefundOutcomeDto> {
    return this.refunds.refund(orderId, dto.reason, user.id);
  }
}
