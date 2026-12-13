import { ApiProperty } from '@nestjs/swagger';

/** Response models for notification preferences and device registration. */

export class PreferencesDto {
  @ApiProperty() news!: boolean;
  @ApiProperty() matches!: boolean;
  @ApiProperty() goals!: boolean;
  @ApiProperty() tickets!: boolean;
  @ApiProperty() store!: boolean;
  @ApiProperty() community!: boolean;
  @ApiProperty() favouritePlayers!: boolean;
  @ApiProperty() marketing!: boolean;

  @ApiProperty({ nullable: true, type: String, description: 'HH:MM, or null' })
  quietHoursStart!: string | null;

  @ApiProperty({ nullable: true, type: String, description: 'HH:MM, or null' })
  quietHoursEnd!: string | null;
}

export class DeviceViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() platform!: string;

  @ApiProperty({ nullable: true, type: String })
  appVersion!: string | null;

  @ApiProperty({ nullable: true, type: String })
  osVersion!: string | null;

  @ApiProperty() lastSeenAt!: string;

  /** The token itself is never returned — it is a delivery credential. */
  @ApiProperty() notificationsEnabled!: boolean;
}

export class DeviceRegisteredDto {
  @ApiProperty() id!: string;
}

export class DeviceDetachedDto {
  @ApiProperty({ enum: [true] })
  detached!: true;
}
