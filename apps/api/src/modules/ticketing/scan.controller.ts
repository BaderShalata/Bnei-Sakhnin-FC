import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

import {
  CurrentUser,
  RequirePermissions,
  type AuthenticatedUser,
} from '@/shared/authz/authz.decorators';
import { PERMISSIONS } from '@/shared/authz/permissions';
import { ScanService } from './scan.service';

class ScanDto {
  @ApiProperty({ description: 'The token read from the QR code' })
  @IsString()
  @MaxLength(2048)
  token!: string;

  @ApiProperty()
  @IsUUID('all')
  matchId!: string;

  @ApiProperty({ required: false, example: 'North 3' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  gate?: string;
}

@ApiTags('scanner')
@Controller({ path: 'scan', version: '1' })
export class ScanController {
  constructor(private readonly scanner: ScanService) {}

  @Post()
  @RequirePermissions(PERMISSIONS.TICKET_SCAN)
  @ApiOperation({
    summary: 'Admit a ticket',
    description:
      'The check and the mark are one statement, so two gates presented with the same ' +
      'screenshot cannot both admit. A duplicate returns when and where it was first used.',
  })
  scan(@Body() dto: ScanDto, @CurrentUser() user: AuthenticatedUser) {
    return this.scanner.scan(dto.token, dto.matchId, {
      id: user.id,
      ...(dto.gate ? { gate: dto.gate } : {}),
    });
  }

  @Get('manifest/:matchId')
  @RequirePermissions(PERMISSIONS.TICKET_SCAN)
  @ApiOperation({
    summary: 'Offline manifest for a match',
    description:
      'Hashes and the public key, so a gate can keep working when the stadium network ' +
      'cannot. A lost scanner reveals which tickets exist, never who holds them.',
  })
  manifest(@Param('matchId') matchId: string) {
    return this.scanner.manifest(matchId);
  }
}
