import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDate,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

import {
  CurrentUser,
  RequirePermissions,
  type AuthenticatedUser,
} from '@/shared/authz/authz.decorators';
import { PERMISSIONS } from '@/shared/authz/permissions';
import { ScanService } from './scan.service';
import {
  ManifestDto,
  ReconciledScanDto,
  ScanOutcomeDto,
  ScanSummaryDto,
} from './scan.responses';
import { ScannerDeviceGuard, type ScannerRequest } from './scanner-device.guard';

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

class OfflineScanDto {
  @ApiProperty({ description: "The scanner's own id for this scan" })
  @IsUUID('all')
  clientScanId!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(2048)
  token!: string;

  @ApiProperty({ description: 'When the gate scanned it, by the device clock' })
  @Type(() => Date)
  @IsDate()
  scannedAt!: Date;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  gate?: string;
}

class OverrideDto {
  @ApiProperty()
  @IsUUID('all')
  matchId!: string;

  @ApiProperty({ description: 'Required. This is the only record of the decision.' })
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  reason!: string;

  @ApiProperty({ required: false, example: 'North 3' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  gate?: string;
}

class SyncDto {
  @ApiProperty()
  @IsUUID('all')
  matchId!: string;

  @ApiProperty({ type: [OfflineScanDto] })
  @IsArray()
  // A bound, because a device that has been offline for a whole match still has to upload in
  // pieces small enough to survive the connection that finally came back.
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => OfflineScanDto)
  scans!: OfflineScanDto[];
}

/**
 * The gate.
 *
 * Every route here needs both a session holding `ticket.scan` **and** an enrolled device.
 * The two answer different questions — who is operating the scanner, and which scanner — and
 * neither substitutes for the other. See ScannerDeviceGuard.
 */
@ApiTags('scanner')
@Controller({ path: 'scan', version: '1' })
@UseGuards(ScannerDeviceGuard)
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
  @ApiCreatedResponse({ type: ScanOutcomeDto })
  scan(
    @Body() dto: ScanDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: ScannerRequest,
  ) {
    return this.scanner.scan(dto.token, dto.matchId, {
      id: user.id,
      ...(dto.gate ? { gate: dto.gate } : {}),
      ...(request.scannerDevice ? { deviceId: request.scannerDevice.id } : {}),
    });
  }

  @Post('sync')
  @RequirePermissions(PERMISSIONS.TICKET_SCAN)
  @ApiOperation({
    summary: 'Upload scans made with no network',
    description:
      'Applied oldest first, so the gate that genuinely admitted somebody first is the one ' +
      'that reads as the admission. Duplicates come back as conflicts rather than being ' +
      'discarded — they are the point of reconciling at all. Safe to retry: each scan ' +
      'carries the device’s own id and lands once.',
  })
  @ApiCreatedResponse({ type: [ReconciledScanDto] })
  sync(
    @Body() dto: SyncDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: ScannerRequest,
  ) {
    return this.scanner.reconcile(
      dto.matchId,
      dto.scans.map((s) => ({
        clientScanId: s.clientScanId,
        token: s.token,
        scannedAt: s.scannedAt,
        ...(s.gate ? { gate: s.gate } : {}),
      })),
      {
        id: user.id,
        ...(request.scannerDevice ? { deviceId: request.scannerDevice.id } : {}),
      },
    );
  }

  @Post('override')
  @RequirePermissions(PERMISSIONS.TICKET_OVERRIDE)
  @ApiOperation({
    summary: 'Let somebody in that the system refused',
    description:
      'The escape hatch every gate needs and every gate design forgets. A scanner that ' +
      'cannot be overridden does not stop overrides happening — it moves them to a ' +
      'propped-open door, which leaves no record at all. Requires its own permission and a ' +
      'reason, and is recorded as its own outcome so it can be counted.',
  })
  @ApiCreatedResponse({ type: ScanOutcomeDto })
  override(
    @Body() dto: OverrideDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() request: ScannerRequest,
  ) {
    return this.scanner.manualOverride(dto.matchId, dto.reason, {
      id: user.id,
      ...(dto.gate ? { gate: dto.gate } : {}),
      ...(request.scannerDevice ? { deviceId: request.scannerDevice.id } : {}),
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
  @ApiOkResponse({ type: ManifestDto })
  manifest(@Param('matchId') matchId: string): Promise<ManifestDto> {
    return this.scanner.manifest(matchId);
  }

  @Get('summary/:matchId')
  @RequirePermissions(PERMISSIONS.TICKET_SCAN)
  @ApiOperation({ summary: 'Throughput and refusals per gate, during a match' })
  @ApiOkResponse({ type: ScanSummaryDto })
  summary(@Param('matchId') matchId: string): Promise<ScanSummaryDto> {
    return this.scanner.matchScanSummary(matchId);
  }
}
