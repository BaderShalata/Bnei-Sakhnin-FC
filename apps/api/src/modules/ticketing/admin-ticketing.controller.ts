import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDate,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import {
  CurrentUser,
  RequirePermissions,
  type AuthenticatedUser,
} from '@/shared/authz/authz.decorators';
import { PERMISSIONS } from '@/shared/authz/permissions';
import { OkDto } from '@/shared/http/ok.dto';
import { AdminTicketingService } from './admin-ticketing.service';

export class AdminTicketTypeDto {
  @ApiProperty() id!: string;
  @ApiProperty() key!: string;
  @ApiProperty() name!: string;
  @ApiProperty() priceMinor!: number;
  @ApiProperty() currency!: string;
  @ApiProperty() capacity!: number;
  @ApiProperty() held!: number;
  @ApiProperty() sold!: number;
  @ApiProperty() available!: number;
  @ApiProperty() salesCloseAt!: string;
  @ApiProperty() maxPerUser!: number;
  @ApiProperty() onSale!: boolean;
  @ApiProperty() revenueMinor!: number;
}

export class CreatedIdDto {
  @ApiProperty() id!: string;
}

class CreateTicketTypeDto {
  @ApiProperty()
  @IsUUID('all')
  matchId!: string;

  @ApiProperty({ example: 'standing' })
  @IsString()
  // A stable machine key, not a label: it appears in reporting and in reconciliation against
  // whatever the club's finance system calls the same thing.
  @Matches(/^[a-z][a-z0-9_]{1,39}$/, {
    message: 'The key must be lowercase letters, numbers and underscores.',
  })
  key!: string;

  @ApiProperty({ example: 'مدرج الوقوف' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  nameAr!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  nameHe?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  nameEn?: string;

  @ApiProperty({ description: 'Agorot. Never shekels, never a float.', example: 4500 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  // A million agorot is ten thousand shekels for one ticket. Somebody has mistyped.
  @Max(1_000_000)
  priceMinor!: number;

  @ApiProperty({ example: 500 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  // Doha Stadium holds about 5,000. A hundred thousand is a typo, and a typo in capacity
  // oversells a ground.
  @Max(100_000)
  capacity!: number;

  @ApiProperty()
  @Type(() => Date)
  @IsDate()
  salesCloseAt!: Date;

  @ApiProperty({ example: 6 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  maxPerUser!: number;
}

class UpdateTicketTypeDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  priceMinor?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100_000)
  capacity?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  salesCloseAt?: Date;

  @ApiProperty({ required: false })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  maxPerUser?: number;
}

@ApiTags('admin')
@Controller({ path: 'admin/tickets', version: '1' })
export class AdminTicketingController {
  constructor(private readonly tickets: AdminTicketingService) {}

  @Get('types')
  @RequirePermissions(PERMISSIONS.TICKET_READ)
  @ApiOperation({ summary: 'What is on sale for a fixture, with held and sold counts' })
  @ApiOkResponse({ type: [AdminTicketTypeDto] })
  list(@Query('matchId') matchId: string): Promise<AdminTicketTypeDto[]> {
    return this.tickets.listForMatch(matchId);
  }

  @Post('types')
  @RequirePermissions(PERMISSIONS.TICKET_MANAGE)
  @ApiOperation({ summary: 'Put a ticket on sale' })
  @ApiCreatedResponse({ type: CreatedIdDto })
  create(
    @Body() dto: CreateTicketTypeDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<CreatedIdDto> {
    return this.tickets.create(dto, user.id);
  }

  @Patch('types/:id')
  @RequirePermissions(PERMISSIONS.INVENTORY_MANAGE)
  @ApiOperation({
    summary: 'Change price, capacity, closing time or the per-supporter limit',
    description:
      'Capacity cannot go below what is already held or sold — the database refuses, and ' +
      'this refuses first with a sentence that names the number.',
  })
  @ApiOkResponse({ type: OkDto })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateTicketTypeDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OkDto> {
    await this.tickets.update(id, dto, user.id);
    return { ok: true };
  }

  @Post('types/:id/close')
  @RequirePermissions(PERMISSIONS.INVENTORY_MANAGE)
  @ApiOperation({
    summary: 'Stop selling this immediately',
    description:
      'One button, because it is reached for under pressure. Holds already placed are left ' +
      'to run out on their own.',
  })
  @ApiOkResponse({ type: OkDto })
  async close(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OkDto> {
    await this.tickets.closeSales(id, user.id);
    return { ok: true };
  }
}
