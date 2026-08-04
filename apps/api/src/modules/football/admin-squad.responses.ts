import { ApiProperty } from '@nestjs/swagger';

/**
 * Response models for the admin squad endpoints — the first domain whose responses the
 * OpenAPI contract actually describes.
 *
 * These classes are used twice, and both uses matter:
 *
 * 1. As `@ApiOkResponse` types, they put the response shape into `openapi.json`, which is
 *    what lets the admin consume generated types instead of hand-declaring its own view
 *    of every payload.
 * 2. As the controller methods' declared return types, they make `tsc` structurally check
 *    the service's actual return values against the published contract. Without that, a
 *    renamed field would update the code and leave the contract lying.
 *
 * Keep them describing what the service *returns*, never what would be convenient: the
 * media reference's `url` is optional because `MediaService.resolve` returns null for an
 * asset that is not ready, and the spread of null leaves `{ id }` alone.
 */

export class AdminMediaRefDto {
  @ApiProperty() id!: string;

  @ApiProperty({ required: false })
  url?: string;

  @ApiProperty({ required: false, nullable: true, type: String })
  altText?: string | null;
}

export class AdminPlayerRowDto {
  @ApiProperty() id!: string;
  @ApiProperty() slug!: string;

  @ApiProperty({ nullable: true, type: Number })
  squadNumber!: number | null;

  @ApiProperty() position!: string;
  @ApiProperty() isActive!: boolean;
  @ApiProperty() version!: number;

  @ApiProperty({ type: [String] })
  locales!: string[];

  @ApiProperty() name!: string;
}

export class AdminPlayerTranslationDto {
  @ApiProperty() locale!: string;
  @ApiProperty() fullName!: string;
  @ApiProperty() shortName!: string;

  @ApiProperty({ nullable: true, type: String })
  biography!: string | null;
}

export class AdminPlayerDetailDto {
  @ApiProperty() id!: string;
  @ApiProperty() slug!: string;
  @ApiProperty() position!: string;

  @ApiProperty({ nullable: true, type: Number })
  squadNumber!: number | null;

  @ApiProperty({ nullable: true, type: String })
  nationality!: string | null;

  @ApiProperty({ nullable: true, type: Number })
  heightCm!: number | null;

  @ApiProperty({ nullable: true, type: String, description: 'ISO date, yyyy-mm-dd' })
  dateOfBirth!: string | null;

  @ApiProperty() isActive!: boolean;
  @ApiProperty() version!: number;

  @ApiProperty({ nullable: true, type: AdminMediaRefDto })
  photo!: AdminMediaRefDto | null;

  @ApiProperty({ type: [AdminPlayerTranslationDto] })
  translations!: AdminPlayerTranslationDto[];
}

export class AdminStaffRowDto {
  @ApiProperty() id!: string;
  @ApiProperty() slug!: string;
  @ApiProperty() role!: string;
  @ApiProperty() sortOrder!: number;
  @ApiProperty() isActive!: boolean;

  @ApiProperty({ type: [String] })
  locales!: string[];

  @ApiProperty() name!: string;
}

export class AdminStaffTranslationDto {
  @ApiProperty() locale!: string;
  @ApiProperty() fullName!: string;
  @ApiProperty() roleName!: string;
}

export class AdminStaffDetailDto {
  @ApiProperty() id!: string;
  @ApiProperty() slug!: string;
  @ApiProperty() role!: string;
  @ApiProperty() sortOrder!: number;
  @ApiProperty() isActive!: boolean;

  @ApiProperty({ nullable: true, type: AdminMediaRefDto })
  photo!: AdminMediaRefDto | null;

  @ApiProperty({ type: [AdminStaffTranslationDto] })
  translations!: AdminStaffTranslationDto[];
}
