import { Body, Controller, Get, Param, Post } from '@nestjs/common';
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
import { OkDto } from '@/shared/http/ok.dto';
import { ScannerDeviceService } from './scanner-device.service';

export class ScannerDeviceDto {
  @ApiProperty() id!: string;
  @ApiProperty() label!: string;

  @ApiProperty({ nullable: true, type: String })
  revokedAt!: string | null;

  @ApiProperty({ nullable: true, type: String })
  revokedReason!: string | null;

  @ApiProperty({ nullable: true, type: String })
  lastSeenAt!: string | null;

  @ApiProperty() createdAt!: string;
  @ApiProperty() scanCount!: number;
}

export class EnrolledDeviceDto {
  @ApiProperty() id!: string;
  @ApiProperty() label!: string;

  /** Shown once. Stored as a hash and never retrievable again. */
  @ApiProperty() token!: string;
}

class EnrolDeviceDto {
  @ApiProperty({ example: 'North gate — handset 2' })
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  label!: string;
}

class RevokeDeviceDto {
  @ApiProperty({ example: 'Lost at the North gate, 14 August' })
  @IsString()
  // Required, and the database agrees: ck_scanner_devices_revocation. A revocation with no
  // reason is an entry nobody can act on six weeks later.
  @MinLength(3)
  @MaxLength(200)
  reason!: string;
}

@ApiTags('admin')
@Controller({ path: 'admin/scanner-devices', version: '1' })
export class AdminScannerController {
  constructor(private readonly devices: ScannerDeviceService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.TICKET_MANAGE)
  @ApiOperation({ summary: 'Enrolled scanners, live and revoked' })
  @ApiOkResponse({ type: [ScannerDeviceDto] })
  list(): Promise<ScannerDeviceDto[]> {
    return this.devices.list();
  }

  @Post()
  @RequirePermissions(PERMISSIONS.TICKET_MANAGE)
  @ApiOperation({
    summary: 'Enrol a scanner',
    description:
      'Returns the device token **once**. It is stored as a hash and cannot be shown ' +
      'again — losing it means enrolling a new device, which is thirty seconds of work.',
  })
  @ApiCreatedResponse({ type: EnrolledDeviceDto })
  enrol(
    @Body() dto: EnrolDeviceDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<EnrolledDeviceDto> {
    return this.devices.enrol(dto.label, user.id);
  }

  @Post(':id/revoke')
  @RequirePermissions(PERMISSIONS.TICKET_MANAGE)
  @ApiOperation({
    summary: 'Stop this scanner working, now',
    description:
      'One-way. A device that has been out of the club’s control is not one anybody should ' +
      'be able to re-admit from a web form.',
  })
  @ApiOkResponse({ type: OkDto })
  async revoke(
    @Param('id') id: string,
    @Body() dto: RevokeDeviceDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OkDto> {
    await this.devices.revoke(id, dto.reason, user.id);
    return { ok: true };
  }
}
