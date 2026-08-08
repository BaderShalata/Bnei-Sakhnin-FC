import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

import {
  CurrentUser,
  RequirePermissions,
  type AuthenticatedUser,
} from '@/shared/authz/authz.decorators';
import { PERMISSIONS } from '@/shared/authz/permissions';
import { OkDto } from '@/shared/http/ok.dto';
import { AdminFlagsService } from './admin-flags.service';

export class FlagViewDto {
  @ApiProperty() key!: string;

  @ApiProperty({ nullable: true, type: String })
  description!: string | null;

  @ApiProperty() isEnabled!: boolean;
  @ApiProperty() killSwitch!: boolean;

  /** What the flag actually resolves to right now, kill switch included. */
  @ApiProperty() effective!: boolean;

  @ApiProperty() updatedAt!: string;

  /** The precondition, where there is one. Shown next to the switch, not in a wiki. */
  @ApiProperty({ nullable: true, type: String })
  precondition!: string | null;

  /** True for flags this codebase actually reads. The rest are rows nothing consults. */
  @ApiProperty() wired!: boolean;
}

class SetFlagDto {
  @ApiProperty()
  @IsBoolean()
  isEnabled!: boolean;

  @ApiProperty({
    description: 'Required. Turning a flag on or off is a decision somebody made.',
  })
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  reason!: string;
}

class KillSwitchDto {
  @ApiProperty()
  @IsBoolean()
  killSwitch!: boolean;

  @ApiProperty()
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  reason!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

/**
 * Feature flags.
 *
 * `feature_flags` has existed since Phase 1 and, until the community needed one, nothing read
 * it and nothing could change it. Switching the community on meant running SQL against
 * production — which is exactly the kind of thing that ends up being done at eleven at night
 * by whoever still has database access, with no record of who or why.
 *
 * Every change carries a reason and is audited, because a flag is a launch decision. The
 * community one in particular has a documented precondition — named moderators and a rota —
 * and "who turned this on and on what basis" is a question somebody will eventually ask.
 */
@ApiTags('admin')
@Controller({ path: 'admin/flags', version: '1' })
export class AdminFlagsController {
  constructor(private readonly flags: AdminFlagsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.FEATURE_FLAG_MANAGE)
  @ApiOperation({ summary: 'Every flag, and what it currently does' })
  @ApiOkResponse({ type: [FlagViewDto] })
  list(): Promise<FlagViewDto[]> {
    return this.flags.list();
  }

  @Patch(':key')
  @RequirePermissions(PERMISSIONS.FEATURE_FLAG_MANAGE)
  @ApiOperation({
    summary: 'Turn a flag on or off',
    description:
      'Takes effect within five seconds — the read cache is deliberately short, because a ' +
      'flag that takes a minute to apply is not one anybody trusts during an incident.',
  })
  @ApiOkResponse({ type: OkDto })
  set(
    @Param('key') key: string,
    @Body() dto: SetFlagDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OkDto> {
    return this.flags.setEnabled(key, dto.isEnabled, dto.reason, user.id);
  }

  @Patch(':key/kill-switch')
  @RequirePermissions(PERMISSIONS.FEATURE_FLAG_MANAGE)
  @ApiOperation({
    summary: 'Pull the emergency stop',
    description:
      'Overrides `isEnabled` entirely. It exists to be reached for during an incident by ' +
      'somebody who should not have to reason about the other columns first.',
  })
  @ApiOkResponse({ type: OkDto })
  kill(
    @Param('key') key: string,
    @Body() dto: KillSwitchDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OkDto> {
    return this.flags.setKillSwitch(key, dto.killSwitch, dto.reason, user.id, dto.note);
  }
}
