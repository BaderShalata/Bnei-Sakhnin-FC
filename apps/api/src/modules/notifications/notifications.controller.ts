import { Body, Controller, Get, Patch, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

import { CurrentUser, type AuthenticatedUser } from '@/shared/authz/authz.decorators';
import { NotificationsService } from './notifications.service';
import {
  DeviceDetachedDto,
  DeviceRegisteredDto,
  DeviceViewDto,
  PreferencesDto,
} from './notifications.responses';

class UpdatePreferencesDto {
  @IsOptional() @IsBoolean() news?: boolean;
  @IsOptional() @IsBoolean() matches?: boolean;
  @IsOptional() @IsBoolean() goals?: boolean;
  @IsOptional() @IsBoolean() tickets?: boolean;
  @IsOptional() @IsBoolean() store?: boolean;
  @IsOptional() @IsBoolean() community?: boolean;
  @IsOptional() @IsBoolean() favouritePlayers?: boolean;

  /** Opt-in, always. Service messages and marketing are different things. */
  @IsOptional() @IsBoolean() marketing?: boolean;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, { message: 'Use a 24-hour time such as 22:00' })
  quietHoursStart?: string | null;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, { message: 'Use a 24-hour time such as 07:00' })
  quietHoursEnd?: string | null;
}

class RegisterDeviceDto {
  @IsString()
  @MaxLength(200)
  deviceIdentifier!: string;

  @IsIn(['ios', 'android', 'web'])
  platform!: 'ios' | 'android' | 'web';

  @IsOptional() @IsString() @MaxLength(400) fcmToken?: string;
  @IsOptional() @IsString() @MaxLength(20) appVersion?: string;
  @IsOptional() @IsString() @MaxLength(40) osVersion?: string;
  @IsOptional() @IsString() @MaxLength(64) timezone?: string;
}

class DetachDeviceDto {
  @IsString()
  @MaxLength(200)
  deviceIdentifier!: string;
}

/**
 * Everything here acts on the caller's own account.
 *
 * No permission is declared because none applies — ownership is the control, and the
 * user id comes from the verified token rather than the request body. A `userId`
 * parameter here would be an authorisation bypass waiting to be found.
 */
@ApiTags('me')
@Controller({ path: 'me', version: '1' })
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get('notification-preferences')
  @ApiOperation({ summary: 'The caller’s notification preferences' })
  @ApiOkResponse({ type: PreferencesDto })
  get(@CurrentUser() user: AuthenticatedUser): Promise<PreferencesDto> {
    return this.notifications.preferences(user.id);
  }

  @Patch('notification-preferences')
  @ApiOperation({
    summary: 'Update notification preferences',
    description: 'Quiet hours must be set or cleared as a pair.',
  })
  @ApiOkResponse({ type: PreferencesDto })
  update(
    @Body() dto: UpdatePreferencesDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<PreferencesDto> {
    return this.notifications.updatePreferences(user.id, dto);
  }

  @Get('devices')
  @ApiOperation({ summary: 'Devices registered to the caller' })
  @ApiOkResponse({ type: [DeviceViewDto] })
  devices(@CurrentUser() user: AuthenticatedUser): Promise<DeviceViewDto[]> {
    return this.notifications.listDevices(user.id);
  }

  @Post('devices')
  @ApiOperation({
    summary: 'Register or refresh this device',
    description:
      'Keyed on the device identifier, so reopening the app updates the row rather than ' +
      'adding another. A token seen on a different device is detached from it first.',
  })
  @ApiCreatedResponse({ type: DeviceRegisteredDto })
  register(
    @Body() dto: RegisterDeviceDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<DeviceRegisteredDto> {
    return this.notifications.registerDevice(user.id, dto);
  }

  @Post('devices/detach')
  @ApiOperation({
    summary: 'Stop sending notifications to this device',
    description:
      'Called on sign-out. On a shared phone, leaving the token attached sends the next ' +
      'person’s notifications to the previous account holder.',
  })
  @ApiCreatedResponse({ type: DeviceDetachedDto })
  async detach(
    @Body() dto: DetachDeviceDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<DeviceDetachedDto> {
    await this.notifications.detachDevice(user.id, dto.deviceIdentifier);
    return { detached: true };
  }
}
