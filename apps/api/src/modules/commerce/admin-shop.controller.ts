import { Body, Controller, Delete, Get, Param, Patch, Post, Put } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

import {
  CurrentUser,
  RequirePermissions,
  type AuthenticatedUser,
} from '@/shared/authz/authz.decorators';
import { PERMISSIONS } from '@/shared/authz/permissions';
import { OkDto } from '@/shared/http/ok.dto';
import { AdminShopService } from './admin-shop.service';

export class AdminVariantDto {
  @ApiProperty() id!: string;
  @ApiProperty() sku!: string;

  @ApiProperty({ nullable: true, type: String })
  size!: string | null;

  @ApiProperty({ nullable: true, type: String })
  colour!: string | null;

  @ApiProperty() priceMinor!: number;
  @ApiProperty() onHand!: number;
  @ApiProperty() reserved!: number;
  @ApiProperty() available!: number;
  @ApiProperty() isActive!: boolean;
}

export class AdminProductImageDto {
  @ApiProperty() id!: string;
  @ApiProperty() url!: string;

  @ApiProperty({ nullable: true, type: String })
  altText!: string | null;
}

export class AdminProductRowDto {
  @ApiProperty() id!: string;
  @ApiProperty() slug!: string;
  @ApiProperty() status!: string;

  /** The Arabic name, or the slug when there is none — what the list shows. */
  @ApiProperty() name!: string;

  /** Every language as stored, so an editing form opens with what is actually there. */
  @ApiProperty() nameAr!: string;

  @ApiProperty({ nullable: true, type: String })
  nameHe!: string | null;

  @ApiProperty({ nullable: true, type: String })
  nameEn!: string | null;

  @ApiProperty({ nullable: true, type: String })
  descriptionAr!: string | null;

  @ApiProperty({ nullable: true, type: String })
  descriptionHe!: string | null;

  @ApiProperty({ nullable: true, type: String })
  descriptionEn!: string | null;

  /** Null when there is none, or when the stored one can no longer be shown. */
  @ApiProperty({ nullable: true, type: AdminProductImageDto })
  image!: AdminProductImageDto | null;

  @ApiProperty({ nullable: true, type: String })
  categorySlug!: string | null;

  @ApiProperty() fromPriceMinor!: number;
  @ApiProperty() currency!: string;

  @ApiProperty({ type: [AdminVariantDto] })
  variants!: AdminVariantDto[];

  @ApiProperty() totalAvailable!: number;
  @ApiProperty() lowStock!: boolean;
}

export class ShopCreatedIdDto {
  @ApiProperty() id!: string;
}

export class StockLevelDto {
  @ApiProperty() onHand!: number;
}

export class PickupLineDto {
  @ApiProperty() sku!: string;

  @ApiProperty({ nullable: true, type: String })
  size!: string | null;

  @ApiProperty() quantity!: number;
  @ApiProperty() productSlug!: string;
}

export class PickupOrderDto {
  @ApiProperty() id!: string;
  @ApiProperty() placedAt!: string;
  @ApiProperty() totalMinor!: number;
  @ApiProperty() currency!: string;
  @ApiProperty() buyer!: string;

  @ApiProperty({ type: [PickupLineDto] })
  lines!: PickupLineDto[];
}

class CreateProductDto {
  @ApiProperty({ example: 'home-shirt-2026' })
  @IsString()
  @Matches(/^[a-z0-9][a-z0-9-]{1,138}$/, {
    message: 'The slug must be lowercase letters, numbers and hyphens.',
  })
  slug!: string;

  @ApiProperty({ example: 'القميص الأساسي 2026' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  nameAr!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  nameHe?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  nameEn?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  descriptionAr?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  descriptionHe?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  descriptionEn?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  categorySlug?: string;

  @ApiProperty({ description: 'Agorot. Never shekels, never a float.', example: 24900 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10_000_00)
  fromPriceMinor!: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID('all')
  imageAssetId?: string;
}

/**
 * The whole editing form. A missing, null or blank optional field clears what was there —
 * see AdminShopService.update. No slug: it is fixed once the product exists.
 */
class UpdateProductDto {
  @ApiProperty({ example: 'القميص الأساسي 2026' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  nameAr!: string;

  @ApiProperty({ required: false, nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  nameHe?: string | null;

  @ApiProperty({ required: false, nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  nameEn?: string | null;

  @ApiProperty({ required: false, nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  descriptionAr?: string | null;

  @ApiProperty({ required: false, nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  descriptionHe?: string | null;

  @ApiProperty({ required: false, nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  descriptionEn?: string | null;

  @ApiProperty({ required: false, nullable: true, type: String })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  categorySlug?: string | null;

  @ApiProperty({ description: 'Agorot. Never shekels, never a float.', example: 24900 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10_000_00)
  fromPriceMinor!: number;

  @ApiProperty({
    required: false,
    nullable: true,
    type: String,
    description: 'A confirmed media asset. Null, blank or absent removes the picture.',
  })
  @IsOptional()
  // Blank is how a cleared form field arrives; it means "no picture", not a malformed id.
  @ValidateIf((_, value) => value !== '')
  @IsUUID('all')
  imageAssetId?: string | null;
}

class UpdateVariantDto {
  @ApiProperty({ required: false, example: 24900 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10_000_00)
  priceMinor?: number;

  @ApiProperty({ required: false, nullable: true, type: String, example: 'XL' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  size?: string | null;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

class SetProductStatusDto {
  @ApiProperty({ enum: ['draft', 'active', 'archived'] })
  @IsIn(['draft', 'active', 'archived'])
  status!: 'draft' | 'active' | 'archived';
}

class AddVariantDto {
  @ApiProperty({ example: 'SHIRT-HOME-26-M' })
  @IsString()
  @MinLength(2)
  @MaxLength(40)
  sku!: string;

  @ApiProperty({ required: false, example: 'M' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  size?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  colour?: string;

  @ApiProperty({ example: 24900 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(10_000_00)
  priceMinor!: number;

  @ApiProperty({ example: 40 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100_000)
  openingStock!: number;
}

class MoveStockDto {
  @ApiProperty({ description: 'Signed. Negative is stock leaving.', example: 12 })
  @Type(() => Number)
  @IsInt()
  @Min(-100_000)
  @Max(100_000)
  delta!: number;

  @ApiProperty({ enum: ['received', 'adjustment', 'returned'] })
  @IsIn(['received', 'adjustment', 'returned'])
  reason!: 'received' | 'adjustment' | 'returned';

  @ApiProperty({ required: false, example: 'Counted the shelf, 14 August' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}

@ApiTags('admin')
@Controller({ path: 'admin/shop', version: '1' })
export class AdminShopController {
  constructor(private readonly shop: AdminShopService) {}

  @Get('products')
  @RequirePermissions(PERMISSIONS.PRODUCT_MANAGE)
  @ApiOperation({ summary: 'Everything in the shop, including drafts' })
  @ApiOkResponse({ type: [AdminProductRowDto] })
  list(): Promise<AdminProductRowDto[]> {
    return this.shop.list();
  }

  @Post('products')
  @RequirePermissions(PERMISSIONS.PRODUCT_MANAGE)
  @ApiOperation({
    summary: 'Create a product',
    description: 'Created as a draft — a half-typed product must not be buyable.',
  })
  @ApiCreatedResponse({ type: ShopCreatedIdDto })
  create(
    @Body() dto: CreateProductDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ShopCreatedIdDto> {
    return this.shop.create(dto, user.id);
  }

  @Put('products/:id')
  @RequirePermissions(PERMISSIONS.PRODUCT_MANAGE)
  @ApiOperation({
    summary: 'Edit a product',
    description:
      'Names, descriptions, category, shop-window price and picture, replaced as a whole: ' +
      'an optional field left out is cleared. The slug cannot change. What a supporter is ' +
      'charged is on each size — see PATCH variants/:id.',
  })
  @ApiOkResponse({ type: ShopCreatedIdDto })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateProductDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ShopCreatedIdDto> {
    return this.shop.update(id, dto, user.id);
  }

  @Patch('products/:id/status')
  @RequirePermissions(PERMISSIONS.PRODUCT_MANAGE)
  @ApiOperation({ summary: 'Put a product on sale, or take it off' })
  @ApiOkResponse({ type: OkDto })
  async setStatus(
    @Param('id') id: string,
    @Body() dto: SetProductStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OkDto> {
    await this.shop.setStatus(id, dto.status, user.id);
    return { ok: true };
  }

  @Delete('products/:id')
  @RequirePermissions(PERMISSIONS.PRODUCT_MANAGE)
  @ApiOperation({
    summary: 'Delete a product',
    description:
      'Gone from the shop, the admin list and every product, size and stock route. Archived and ' +
      'kept as a row (deleted_at): past orders and the pickup counter still read in full, and ' +
      'the stock ledger keeps its history.',
  })
  @ApiOkResponse({ type: OkDto })
  remove(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser): Promise<OkDto> {
    return this.shop.remove(id, user.id);
  }

  @Post('products/:id/variants')
  @RequirePermissions(PERMISSIONS.PRODUCT_MANAGE)
  @ApiOperation({
    summary: 'Add a size or colour',
    description:
      'Opening stock is recorded as a `received` movement, like every other change.',
  })
  @ApiCreatedResponse({ type: ShopCreatedIdDto })
  addVariant(
    @Param('id') id: string,
    @Body() dto: AddVariantDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ShopCreatedIdDto> {
    return this.shop.addVariant(id, dto, user.id);
  }

  @Patch('variants/:id')
  @RequirePermissions(PERMISSIONS.PRODUCT_MANAGE)
  @ApiOperation({
    summary: 'Change a size’s price, label, or whether it is offered',
    description: 'Never its stock: that only moves through POST variants/:id/stock.',
  })
  @ApiOkResponse({ type: ShopCreatedIdDto })
  updateVariant(
    @Param('id') id: string,
    @Body() dto: UpdateVariantDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ShopCreatedIdDto> {
    return this.shop.updateVariant(id, dto, user.id);
  }

  @Post('variants/:id/stock')
  @RequirePermissions(PERMISSIONS.PRODUCT_MANAGE)
  @ApiOperation({
    summary: 'Move stock',
    description:
      'There is deliberately no "set to N". The ledger is what reconciles against the ' +
      'shelf, and a figure that arrived without a movement is one nobody can explain.',
  })
  @ApiCreatedResponse({ type: StockLevelDto })
  moveStock(
    @Param('id') id: string,
    @Body() dto: MoveStockDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<StockLevelDto> {
    return this.shop.moveStock(id, dto.delta, dto.reason, dto.note, user.id);
  }

  @Get('pickups')
  @RequirePermissions(PERMISSIONS.ORDER_READ)
  @ApiOperation({ summary: 'Paid orders waiting at the counter, oldest first' })
  @ApiOkResponse({ type: [PickupOrderDto] })
  pickups(): Promise<PickupOrderDto[]> {
    return this.shop.pickupQueue();
  }

  @Post('orders/:id/collected')
  @RequirePermissions(PERMISSIONS.ORDER_FULFIL)
  @ApiOperation({
    summary: 'Hand an order over',
    description:
      'Only from awaiting-pickup, enforced in the WHERE: two staff marking the same order ' +
      'collected must not both succeed.',
  })
  @ApiOkResponse({ type: OkDto })
  async collected(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OkDto> {
    await this.shop.markCollected(id, user.id);
    return { ok: true };
  }
}
