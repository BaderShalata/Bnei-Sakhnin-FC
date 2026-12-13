import { Body, Controller, Get, Headers, Param, Post, Query } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Length, Max, Min } from 'class-validator';

import { CurrentUser, Public, type AuthenticatedUser } from '@/shared/authz/authz.decorators';
import { AppError } from '@/shared/errors/error-codes';
import { isLocale, parseAcceptLanguage } from '../content/locale';
import { CatalogueService } from './catalogue.service';
import {
  CartViewDto,
  ProductViewDto,
  ShopCheckoutResultDto,
  ShopQuoteDto,
} from './shop.responses';
import { CartService, type CartOwner } from './cart.service';
import { ShopCheckoutService } from './shop-checkout.service';

class AddToCartDto {
  @ApiProperty()
  @IsUUID('all')
  variantId!: string;

  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  // A ceiling on the request as well as on the stock. An unbounded number reaches the
  // availability check as an unbounded query first.
  @Max(50)
  quantity!: number;
}

class SetQuantityDto {
  @ApiProperty()
  @IsUUID('all')
  variantId!: string;

  @ApiProperty({ description: 'Zero removes the line' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(50)
  quantity!: number;
}

class MergeCartDto {
  @ApiProperty({ description: 'The token the app used while signed out' })
  @IsString()
  @Length(16, 64)
  guestToken!: string;
}

class ShopCheckoutDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Length(3, 40)
  couponCode?: string;
}

/**
 * The club shop.
 *
 * Browsing is public; the basket works signed out through a guest token the app generates and
 * keeps, which is what makes "put a shirt in the basket on the bus, sign in at home" work.
 * Checkout requires an account, because an order has to belong to somebody who can be told it
 * is ready to collect.
 */
export class ShopCategoryDto {
  @ApiProperty() slug!: string;
  @ApiProperty() name!: string;
}

@ApiTags('shop')
@Controller({ path: 'shop', version: '1' })
export class ShopController {
  constructor(
    private readonly catalogue: CatalogueService,
    private readonly cart: CartService,
    private readonly checkout: ShopCheckoutService,
  ) {}

  private locale(locale?: string, accept?: string): string {
    return locale && isLocale(locale) ? locale : (parseAcceptLanguage(accept)[0] ?? 'ar');
  }

  /**
   * Who the basket belongs to.
   *
   * A signed-in supporter always wins over a guest token: if both arrive, the token is a
   * leftover from before they signed in and using it would put the shopping in a basket the
   * account cannot see.
   */
  private owner(user: AuthenticatedUser | undefined, guestToken?: string): CartOwner {
    if (user) return { userId: user.id };
    if (guestToken && guestToken.length >= 16) return { guestToken };
    throw AppError.validation('Sign in, or send a basket token.');
  }

  @Get('products')
  @Public()
  @ApiOperation({ summary: 'What is on sale' })
  @ApiOkResponse({ type: [ProductViewDto] })
  products(
    @Query('category') category?: string,
    @Query('locale') locale?: string,
    @Headers('accept-language') accept?: string,
  ): Promise<ProductViewDto[]> {
    return this.catalogue.list(this.locale(locale, accept), category);
  }

  @Get('categories')
  @Public()
  @ApiOperation({ summary: 'Shop categories' })
  @ApiOkResponse({ type: [ShopCategoryDto] })
  categories(
    @Query('locale') locale?: string,
    @Headers('accept-language') accept?: string,
  ): Promise<ShopCategoryDto[]> {
    return this.catalogue.categories(this.locale(locale, accept));
  }

  @Get('products/:slug')
  @Public()
  @ApiOperation({
    summary: 'One product, with its variants',
    description:
      'Availability is `on hand − reserved`. Showing the shelf count would offer the last ' +
      'shirt to a second supporter while the first is entering their card details.',
  })
  @ApiOkResponse({ type: ProductViewDto })
  product(
    @Param('slug') slug: string,
    @Query('locale') locale?: string,
    @Headers('accept-language') accept?: string,
  ): Promise<ProductViewDto> {
    return this.catalogue.bySlug(slug, this.locale(locale, accept));
  }

  @Get('cart')
  @Public()
  @ApiOperation({
    summary: 'The basket',
    description:
      'Priced from the catalogue every time. A cart stores quantities, never prices — a ' +
      'price stored on a cart line is a price that can be edited.',
  })
  @ApiOkResponse({ type: CartViewDto })
  viewCart(
    @CurrentUser() user?: AuthenticatedUser,
    @Headers('x-basket-token') guestToken?: string,
    @Query('locale') locale?: string,
    @Headers('accept-language') accept?: string,
  ): Promise<CartViewDto> {
    return this.cart.view(this.owner(user, guestToken), this.locale(locale, accept));
  }

  @Post('cart/items')
  @Public()
  @ApiOperation({ summary: 'Add to the basket' })
  @ApiCreatedResponse({ type: CartViewDto })
  addToCart(
    @Body() dto: AddToCartDto,
    @CurrentUser() user?: AuthenticatedUser,
    @Headers('x-basket-token') guestToken?: string,
    @Query('locale') locale?: string,
    @Headers('accept-language') accept?: string,
  ): Promise<CartViewDto> {
    return this.cart.add(
      this.owner(user, guestToken),
      dto.variantId,
      dto.quantity,
      this.locale(locale, accept),
    );
  }

  @Post('cart/quantity')
  @Public()
  @ApiOperation({ summary: 'Change a quantity, or remove a line with zero' })
  @ApiCreatedResponse({ type: CartViewDto })
  setQuantity(
    @Body() dto: SetQuantityDto,
    @CurrentUser() user?: AuthenticatedUser,
    @Headers('x-basket-token') guestToken?: string,
    @Query('locale') locale?: string,
    @Headers('accept-language') accept?: string,
  ): Promise<CartViewDto> {
    return this.cart.setQuantity(
      this.owner(user, guestToken),
      dto.variantId,
      dto.quantity,
      this.locale(locale, accept),
    );
  }

  @Post('cart/merge')
  @ApiOperation({
    summary: 'Fold a guest basket into the account on sign-in',
    description:
      'Quantities are summed and then clamped to stock. Nothing to merge is a success, not ' +
      'a 404 — the app calls this on every sign-in.',
  })
  @ApiCreatedResponse({ type: CartViewDto })
  merge(
    @Body() dto: MergeCartDto,
    @CurrentUser() user: AuthenticatedUser,
    @Query('locale') locale?: string,
    @Headers('accept-language') accept?: string,
  ): Promise<CartViewDto> {
    return this.cart.merge(dto.guestToken, user.id, this.locale(locale, accept));
  }

  @Post('quote')
  @ApiOperation({
    summary: 'What the basket would cost, with a code applied',
    description:
      'Reserves nothing. A supporter should see what a code does before committing.',
  })
  @ApiCreatedResponse({ type: ShopQuoteDto })
  quote(
    @Body() dto: ShopCheckoutDto,
    @CurrentUser() user: AuthenticatedUser,
    @Query('locale') locale?: string,
    @Headers('accept-language') accept?: string,
  ): Promise<ShopQuoteDto> {
    return this.checkout.quote(user.id, dto.couponCode, this.locale(locale, accept));
  }

  @Post('checkout')
  @ApiOperation({
    summary: 'Reserve the stock and start a payment',
    description:
      'Requires an Idempotency-Key header. Prices come from the locked variant rows, never ' +
      'from the basket and never from the request.',
  })
  @ApiCreatedResponse({ type: ShopCheckoutResultDto })
  startCheckout(
    @Body() dto: ShopCheckoutDto,
    @CurrentUser() user: AuthenticatedUser,
    @Headers('idempotency-key') idempotencyKey?: string,
    @Query('locale') locale?: string,
    @Headers('accept-language') accept?: string,
  ): Promise<ShopCheckoutResultDto> {
    if (!idempotencyKey) {
      throw AppError.validation('An Idempotency-Key header is required for checkout.');
    }
    return this.checkout.checkout(
      user.id,
      idempotencyKey,
      dto.couponCode,
      this.locale(locale, accept),
    );
  }
}
