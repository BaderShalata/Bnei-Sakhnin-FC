import { Body, Controller, Get, Param, Post, Put } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

import {
  CurrentUser,
  RequirePermissions,
  type AuthenticatedUser,
} from '@/shared/authz/authz.decorators';
import { PERMISSIONS } from '@/shared/authz/permissions';
import {
  AdminPlayerDetailDto,
  AdminPlayerRowDto,
  AdminStaffDetailDto,
  AdminStaffRowDto,
} from './admin-squad.responses';
import { AdminSquadService } from './admin-squad.service';

class PlayerTranslationDto {
  @IsIn(['ar', 'he', 'en']) locale!: string;
  @IsString() @MinLength(1) @MaxLength(120) fullName!: string;
  @IsString() @MinLength(1) @MaxLength(60) shortName!: string;
  @IsOptional() @IsString() biography?: string;
}

class UpsertPlayerDto {
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'Slug must be lowercase words separated by single hyphens',
  })
  @MaxLength(80)
  slug!: string;

  @IsIn(['goalkeeper', 'defender', 'midfielder', 'forward'])
  position!: 'goalkeeper' | 'defender' | 'midfielder' | 'forward';

  @IsOptional() @IsInt() @Min(1) @Max(99) squadNumber?: number;

  // ISO 3166-1 alpha-2, so the displayed name can be translated without a migration.
  @IsOptional() @IsString() @MaxLength(2) nationality?: string;
  @IsOptional() @IsInt() @Min(140) @Max(230) heightCm?: number;
  @IsOptional() @IsISO8601() dateOfBirth?: string;
  @IsOptional() @IsString() photoAssetId?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PlayerTranslationDto)
  translations!: PlayerTranslationDto[];
}

class UpdatePlayerDto extends UpsertPlayerDto {
  @IsInt() @Min(1) version!: number;
}

class StaffTranslationDto {
  @IsIn(['ar', 'he', 'en']) locale!: string;
  @IsString() @MinLength(1) @MaxLength(120) fullName!: string;

  /// Translated separately from the role enum: "Head Coach" and "المدرب الرئيسي" are the
  /// same role, and a supporter should read it in their own language.
  @IsString() @MinLength(1) @MaxLength(80) roleName!: string;
}

class UpsertStaffDto {
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'Slug must be lowercase words separated by single hyphens',
  })
  @MaxLength(80)
  slug!: string;

  @IsIn([
    'head_coach',
    'assistant_coach',
    'goalkeeping_coach',
    'fitness_coach',
    'physiotherapist',
    'analyst',
    'manager',
  ])
  role!: string;

  @IsOptional() @IsString() photoAssetId?: string;
  @IsOptional() @IsInt() @Min(0) @Max(99) sortOrder?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => StaffTranslationDto)
  translations!: StaffTranslationDto[];
}

@ApiTags('admin/squad')
@Controller({ path: 'admin/squad', version: '1' })
export class AdminSquadController {
  constructor(private readonly squad: AdminSquadService) {}

  // The declared return types are half the point: they make tsc check the service's real
  // return values against the same classes the contract publishes, so a renamed field
  // cannot update the code and leave openapi.json lying.
  @Get('players')
  @RequirePermissions(PERMISSIONS.PLAYER_MANAGE)
  @ApiOperation({ summary: 'All players, active and inactive' })
  @ApiOkResponse({ type: [AdminPlayerRowDto] })
  list(): Promise<AdminPlayerRowDto[]> {
    return this.squad.list();
  }

  @Get('players/:id')
  @RequirePermissions(PERMISSIONS.PLAYER_MANAGE)
  @ApiOperation({ summary: 'One player with every translation' })
  @ApiOkResponse({ type: AdminPlayerDetailDto })
  byId(@Param('id') id: string): Promise<AdminPlayerDetailDto> {
    return this.squad.byId(id);
  }

  @Post('players')
  @RequirePermissions(PERMISSIONS.PLAYER_MANAGE)
  @ApiOperation({ summary: 'Add a player' })
  @ApiCreatedResponse({ type: AdminPlayerDetailDto })
  create(
    @Body() dto: UpsertPlayerDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AdminPlayerDetailDto> {
    return this.squad.create(dto, user.id);
  }

  @Put('players/:id')
  @RequirePermissions(PERMISSIONS.PLAYER_MANAGE)
  @ApiOperation({
    summary: 'Update a player',
    description:
      'Optimistically locked. Squad numbers are unique among active players — two ' +
      'number 9s makes every lineup ambiguous.',
  })
  @ApiOkResponse({ type: AdminPlayerDetailDto })
  update(
    @Param('id') id: string,
    @Body() dto: UpdatePlayerDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AdminPlayerDetailDto> {
    return this.squad.update(id, dto.version, dto, user.id);
  }

  @Get('staff')
  @RequirePermissions(PERMISSIONS.PLAYER_MANAGE)
  @ApiOperation({ summary: 'All staff, active and inactive' })
  @ApiOkResponse({ type: [AdminStaffRowDto] })
  listStaff(): Promise<AdminStaffRowDto[]> {
    return this.squad.listStaff();
  }

  @Get('staff/:id')
  @RequirePermissions(PERMISSIONS.PLAYER_MANAGE)
  @ApiOperation({ summary: 'One staff member with every translation' })
  @ApiOkResponse({ type: AdminStaffDetailDto })
  staffById(@Param('id') id: string): Promise<AdminStaffDetailDto> {
    return this.squad.staffById(id);
  }

  @Post('staff')
  @RequirePermissions(PERMISSIONS.PLAYER_MANAGE)
  @ApiOperation({ summary: 'Add a staff member' })
  @ApiCreatedResponse({ type: AdminStaffDetailDto })
  createStaff(
    @Body() dto: UpsertStaffDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AdminStaffDetailDto> {
    return this.squad.createStaff(dto, user.id);
  }

  @Put('staff/:id')
  @RequirePermissions(PERMISSIONS.PLAYER_MANAGE)
  @ApiOperation({
    summary: 'Update a staff member',
    description:
      'No optimistic locking here, unlike players: a staff list is edited rarely and by ' +
      'one person, so a version field would be ceremony without a corresponding risk.',
  })
  @ApiOkResponse({ type: AdminStaffDetailDto })
  updateStaff(
    @Param('id') id: string,
    @Body() dto: UpsertStaffDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AdminStaffDetailDto> {
    return this.squad.updateStaff(id, dto, user.id);
  }
}
