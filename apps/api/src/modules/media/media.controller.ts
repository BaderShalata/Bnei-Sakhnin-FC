import { Body, Controller, Param, Post } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

import {
  CurrentUser,
  RequirePermissions,
  type AuthenticatedUser,
} from '@/shared/authz/authz.decorators';
import { PERMISSIONS } from '@/shared/authz/permissions';
import { MediaService } from './media.service';

export class UploadUrlDto {
  @ApiProperty() assetId!: string;
  @ApiProperty() uploadUrl!: string;
  @ApiProperty() expiresInSeconds!: number;
}

export class ConfirmedAssetDto {
  @ApiProperty() id!: string;
  @ApiProperty() url!: string;
}

class CreateUploadUrlDto {
  @IsIn(['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
  mimeType!: string;

  @IsInt()
  @Min(1)
  @Max(8 * 1024 * 1024)
  sizeBytes!: number;
}

class ConfirmUploadDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  altTextAr?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  altTextHe?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  altTextEn?: string;
}

@ApiTags('admin/media')
@Controller({ path: 'admin/media', version: '1' })
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Post('upload-url')
  @RequirePermissions(PERMISSIONS.MEDIA_UPLOAD)
  @ApiOperation({
    summary: 'Request a presigned upload URL',
    description:
      'The object key is generated server-side. Bytes go straight from the browser to ' +
      'storage rather than through the API.',
  })
  @ApiCreatedResponse({ type: UploadUrlDto })
  createUploadUrl(
    @Body() dto: CreateUploadUrlDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<UploadUrlDto> {
    return this.media.createUploadUrl(
      { declaredMimeType: dto.mimeType, sizeBytes: dto.sizeBytes },
      user.id,
    );
  }

  @Post(':id/confirm')
  @RequirePermissions(PERMISSIONS.MEDIA_UPLOAD)
  @ApiOperation({
    summary: 'Confirm an upload and make the asset usable',
    description:
      'Sniffs the real file type from its magic number and reads the stored size back ' +
      'from storage, because everything known until now came from the client. Requires ' +
      'alternative text.',
  })
  @ApiOkResponse({ type: ConfirmedAssetDto })
  confirm(
    @Param('id') id: string,
    @Body() dto: ConfirmUploadDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ConfirmedAssetDto> {
    return this.media.confirmUpload(
      id,
      { ar: dto.altTextAr, he: dto.altTextHe, en: dto.altTextEn },
      user.id,
    );
  }
}
