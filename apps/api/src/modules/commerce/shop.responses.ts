import { ApiProperty } from '@nestjs/swagger';

/** Response models for the public shop: catalogue, basket, quote, checkout. */

export class ProductImageDto {
  @ApiProperty() url!: string;

  @ApiProperty({ nullable: true, type: String })
  altText!: string | null;
}

export class VariantViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() sku!: string;

  @ApiProperty({ nullable: true, type: String })
  size!: string | null;

  @ApiProperty({ nullable: true, type: String })
  colour!: string | null;

  @ApiProperty() priceMinor!: number;
  @ApiProperty() currency!: string;

  /** What a supporter may actually add. Reserved is somebody else's part-finished purchase. */
  @ApiProperty() available!: number;
}

export class ProductViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() slug!: string;
  @ApiProperty() name!: string;

  @ApiProperty({ nullable: true, type: String })
  description!: string | null;

  @ApiProperty() fromPriceMinor!: number;
  @ApiProperty() currency!: string;

  @ApiProperty({ nullable: true, type: ProductImageDto })
  image!: ProductImageDto | null;

  @ApiProperty({ nullable: true, type: String })
  categorySlug!: string | null;

  @ApiProperty() inStock!: boolean;

  @ApiProperty({ type: [VariantViewDto] })
  variants!: VariantViewDto[];
}

export class CartLineDto {
  @ApiProperty() variantId!: string;
  @ApiProperty() productSlug!: string;
  @ApiProperty() name!: string;

  @ApiProperty({ nullable: true, type: String })
  size!: string | null;

  @ApiProperty({ nullable: true, type: String })
  colour!: string | null;

  @ApiProperty() quantity!: number;
  @ApiProperty() unitPriceMinor!: number;
  @ApiProperty() lineTotalMinor!: number;

  /** What is actually left, so a cart cannot silently exceed the shelf. */
  @ApiProperty() available!: number;
}

export class CartViewDto {
  @ApiProperty() id!: string;
  @ApiProperty() currency!: string;

  @ApiProperty({ type: [CartLineDto] })
  lines!: CartLineDto[];

  @ApiProperty() subtotalMinor!: number;

  /** True when something in the basket can no longer be bought in the quantity asked. */
  @ApiProperty() needsAttention!: boolean;
}

export class ShopQuoteDto {
  @ApiProperty() subtotalMinor!: number;
  @ApiProperty() discountMinor!: number;
  @ApiProperty() memberDiscountMinor!: number;
  @ApiProperty() couponDiscountMinor!: number;
  @ApiProperty() totalMinor!: number;
  @ApiProperty() currency!: string;

  @ApiProperty({ nullable: true, type: String })
  couponCode!: string | null;

  @ApiProperty({ type: [CartLineDto] })
  lines!: CartLineDto[];

  @ApiProperty() needsAttention!: boolean;
}

export class ShopCheckoutResultDto {
  @ApiProperty() orderId!: string;
  @ApiProperty() subtotalMinor!: number;
  @ApiProperty() discountMinor!: number;
  @ApiProperty() totalMinor!: number;
  @ApiProperty() currency!: string;
  @ApiProperty() redirectUrl!: string;
  @ApiProperty() status!: string;
}
