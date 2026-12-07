import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';
import { resolveTranslation } from '../content/locale';

/**
 * Whether a size can be bought at all, before stock is asked. The same rule as checkout:
 * the size on sale, its product on sale, and the product not deleted. A product taken off
 * sale or deleted after it went into a basket stays visible there, at nothing available,
 * rather than vanishing from under the supporter.
 */
function buyable(variant: {
  isActive: boolean;
  product: { status: string; deletedAt: Date | null };
}): boolean {
  return (
    variant.isActive &&
    variant.product.status === 'active' &&
    variant.product.deletedAt === null
  );
}

export interface CartLine {
  variantId: string;
  productSlug: string;
  name: string;
  size: string | null;
  colour: string | null;
  quantity: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
  /** What is actually left. Shown so a cart cannot silently exceed the shelf. */
  available: number;
}

export interface CartView {
  id: string;
  currency: string;
  lines: CartLine[];
  subtotalMinor: number;
  /** True when something in the basket can no longer be bought in the quantity asked for. */
  needsAttention: boolean;
}

/** Who a cart belongs to: a signed-in supporter, or a guest token the client generated. */
export type CartOwner = { userId: string } | { guestToken: string };

/**
 * The basket.
 *
 * A cart holds **no prices**. Every total on the way out is computed from the catalogue at
 * the moment it is asked for, and the checkout computes it again from the same place. A price
 * stored on a cart line is a price that can be edited, and this project has already shipped
 * a client-trusted price once (audit §9.8).
 *
 * Stock is *not* reserved by adding to a cart. A basket somebody abandoned for three weeks
 * must not hold the last shirt — the reservation happens at checkout, for ten minutes, the
 * same shape as a ticket hold.
 */
@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  private where(owner: CartOwner) {
    return 'userId' in owner ? { userId: owner.userId } : { guestToken: owner.guestToken };
  }

  /** Finds the caller's cart, creating one only when something is being put in it. */
  private async find(owner: CartOwner) {
    return this.prisma.cart.findFirst({ where: this.where(owner) });
  }

  private async findOrCreate(owner: CartOwner) {
    const existing = await this.find(owner);
    if (existing) return existing;
    return this.prisma.cart.create({ data: { id: uuidv7(), ...this.where(owner) } });
  }

  async view(owner: CartOwner, locale: string): Promise<CartView> {
    const cart = await this.find(owner);
    if (!cart) {
      return {
        id: '',
        currency: 'ILS',
        lines: [],
        subtotalMinor: 0,
        needsAttention: false,
      };
    }
    return this.describe(cart.id, cart.currency, locale);
  }

  async add(
    owner: CartOwner,
    variantId: string,
    quantity: number,
    locale: string,
  ): Promise<CartView> {
    if (quantity < 1) throw AppError.validation('Choose at least one.');

    const variant = await this.prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: { select: { status: true, deletedAt: true } } },
    });
    if (!variant || !buyable(variant)) {
      throw AppError.notFound('Product');
    }

    const cart = await this.findOrCreate(owner);
    const existing = await this.prisma.cartItem.findUnique({
      where: { cartId_variantId: { cartId: cart.id, variantId } },
    });
    const wanted = (existing?.quantity ?? 0) + quantity;

    // Checked against what is actually available, and against the *resulting* quantity rather
    // than the increment — otherwise adding one at a time walks straight past the limit.
    const available = variant.onHand - variant.reserved;
    if (wanted > available) {
      throw AppError.conflict(
        available <= 0 ? 'That size has sold out.' : `Only ${available} left in that size.`,
      );
    }

    await this.prisma.cartItem.upsert({
      where: { cartId_variantId: { cartId: cart.id, variantId } },
      create: { id: uuidv7(), cartId: cart.id, variantId, quantity },
      update: { quantity: wanted },
    });
    await this.touch(cart.id);

    return this.describe(cart.id, cart.currency, locale);
  }

  async setQuantity(
    owner: CartOwner,
    variantId: string,
    quantity: number,
    locale: string,
  ): Promise<CartView> {
    const cart = await this.find(owner);
    if (!cart) throw AppError.notFound('Basket');

    if (quantity <= 0) {
      await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id, variantId } });
    } else {
      const variant = await this.prisma.productVariant.findUnique({
        where: { id: variantId },
        include: { product: { select: { status: true, deletedAt: true } } },
      });
      if (!variant) throw AppError.notFound('Product');
      if (!buyable(variant)) {
        throw AppError.conflict('That item is no longer on sale. Remove it from your basket.');
      }
      const available = variant.onHand - variant.reserved;
      if (quantity > available) {
        throw AppError.conflict(
          available <= 0 ? 'That size has sold out.' : `Only ${available} left in that size.`,
        );
      }
      await this.prisma.cartItem.updateMany({
        where: { cartId: cart.id, variantId },
        data: { quantity },
      });
    }
    await this.touch(cart.id);

    return this.describe(cart.id, cart.currency, locale);
  }

  /**
   * Fold a guest basket into the supporter's own on sign-in.
   *
   * Quantities are **summed, not replaced**, and then clamped to what is in stock. A supporter
   * who put a shirt in the basket on the bus and then signed in should not find it gone, and
   * one who had the same shirt in both baskets should not end up with a duplicate line —
   * `cart_items` has a unique index on `(cart, variant)` precisely so that cannot happen.
   *
   * The guest cart is deleted afterwards. Leaving it would mean the token, which lives in the
   * app's storage, still reaches a basket the supporter believes they have signed into.
   */
  async merge(guestToken: string, userId: string, locale: string): Promise<CartView> {
    const guest = await this.prisma.cart.findUnique({
      where: { guestToken },
      include: { items: true },
    });
    if (!guest || guest.items.length === 0) {
      // Nothing to merge is a success, not a 404: the app calls this on every sign-in and a
      // supporter who never shopped as a guest is the ordinary case.
      if (guest) await this.prisma.cart.delete({ where: { id: guest.id } });
      return this.view({ userId }, locale);
    }

    const mine = await this.findOrCreate({ userId });

    const variants = await this.prisma.productVariant.findMany({
      where: { id: { in: guest.items.map((i) => i.variantId) } },
      include: { product: { select: { status: true, deletedAt: true } } },
    });
    // Something no longer on sale counts as none in stock, so the clamp below drops it.
    const stock = new Map(variants.map((v) => [v.id, buyable(v) ? v.onHand - v.reserved : 0]));

    await this.prisma.$transaction(async (tx) => {
      for (const item of guest.items) {
        const existing = await tx.cartItem.findUnique({
          where: { cartId_variantId: { cartId: mine.id, variantId: item.variantId } },
        });
        const available = stock.get(item.variantId) ?? 0;
        // Clamped rather than refused. Refusing the whole merge because one shirt sold out
        // would lose the rest of the basket, and the supporter did nothing wrong.
        const quantity = Math.min((existing?.quantity ?? 0) + item.quantity, available);
        if (quantity <= 0) continue;

        await tx.cartItem.upsert({
          where: { cartId_variantId: { cartId: mine.id, variantId: item.variantId } },
          create: {
            id: uuidv7(),
            cartId: mine.id,
            variantId: item.variantId,
            quantity,
          },
          update: { quantity },
        });
      }
      await tx.cart.delete({ where: { id: guest.id } });
    });

    return this.describe(mine.id, mine.currency, locale);
  }

  async clear(cartId: string): Promise<void> {
    await this.prisma.cartItem.deleteMany({ where: { cartId } });
  }

  private touch(cartId: string) {
    return this.prisma.cart.update({ where: { id: cartId }, data: {} });
  }

  /** Everything a client needs, priced from the catalogue every time. */
  async describe(cartId: string, currency: string, locale: string): Promise<CartView> {
    const items = await this.prisma.cartItem.findMany({
      where: { cartId },
      include: {
        variant: {
          include: { product: { include: { translations: true } } },
        },
      },
    });

    const lines: CartLine[] = items.map((item) => {
      const available = buyable(item.variant)
        ? item.variant.onHand - item.variant.reserved
        : 0;
      return {
        variantId: item.variantId,
        productSlug: item.variant.product.slug,
        name:
          resolveTranslation(item.variant.product.translations, locale)?.translation.name ??
          item.variant.product.slug,
        size: item.variant.size,
        colour: item.variant.colour,
        quantity: item.quantity,
        unitPriceMinor: item.variant.priceMinor,
        lineTotalMinor: item.variant.priceMinor * item.quantity,
        available: Math.max(0, available),
      };
    });

    return {
      id: cartId,
      currency,
      lines,
      subtotalMinor: lines.reduce((sum, l) => sum + l.lineTotalMinor, 0),
      // Flagged rather than silently trimmed. A basket that quietly changes under a supporter
      // between opening it and paying is how somebody ends up buying the wrong thing.
      needsAttention: lines.some((l) => l.quantity > l.available),
    };
  }
}
