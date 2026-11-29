import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { AuditService } from '@/shared/audit/audit.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';

export interface ProductInput {
  slug: string;
  nameAr: string;
  nameHe?: string;
  nameEn?: string;
  descriptionAr?: string;
  categorySlug?: string;
  fromPriceMinor: number;
  imageAssetId?: string;
}

export interface VariantInput {
  sku: string;
  size?: string;
  colour?: string;
  priceMinor: number;
  openingStock: number;
}

/**
 * Running the shop.
 *
 * Two rules shape everything here:
 *
 * 1. **Stock only moves through the ledger.** There is no "set stock to 40" — there is
 *    "receive 12" and "adjust to 40, because I counted the shelf". `inventory_movements` is
 *    append-only at the database, so a figure nobody can explain is not reachable from this
 *    service or any other.
 * 2. **A product goes on sale deliberately.** New products are `draft`, because a half-typed
 *    product visible in the app is a supporter trying to buy something that does not exist.
 */
@Injectable()
export class AdminShopService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list() {
    const products = await this.prisma.product.findMany({
      orderBy: [{ status: 'asc' }, { sortOrder: 'asc' }],
      include: { translations: true, variants: true, category: { select: { slug: true } } },
    });

    return products.map((p) => ({
      id: p.id,
      slug: p.slug,
      status: p.status,
      name: p.translations.find((t) => t.locale === 'ar')?.name ?? p.slug,
      categorySlug: p.category?.slug ?? null,
      fromPriceMinor: p.fromPriceMinor,
      currency: p.currency,
      variants: p.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        size: v.size,
        colour: v.colour,
        priceMinor: v.priceMinor,
        onHand: v.onHand,
        reserved: v.reserved,
        available: v.onHand - v.reserved,
        isActive: v.isActive,
      })),
      // The number a store manager needs before a match: what is genuinely sellable, not
      // what is on the shelf.
      totalAvailable: p.variants.reduce((sum, v) => sum + (v.onHand - v.reserved), 0),
      lowStock: p.variants.some((v) => v.isActive && v.onHand - v.reserved <= 3),
    }));
  }

  async create(input: ProductInput, actorUserId: string): Promise<{ id: string }> {
    if (!/^[a-z0-9][a-z0-9-]{1,138}$/.test(input.slug)) {
      throw AppError.validation('The slug must be lowercase letters, numbers and hyphens.');
    }
    if (input.fromPriceMinor < 0) throw AppError.validation('A price cannot be negative.');

    const clash = await this.prisma.product.findUnique({ where: { slug: input.slug } });
    if (clash) throw AppError.conflict('A product with that slug already exists.');

    const category = input.categorySlug
      ? await this.prisma.productCategory.findUnique({ where: { slug: input.categorySlug } })
      : null;

    const id = uuidv7();
    await this.prisma.product.create({
      data: {
        id,
        slug: input.slug,
        // Draft. A half-typed product visible in the app is a supporter trying to buy
        // something that does not exist yet.
        status: 'draft',
        fromPriceMinor: input.fromPriceMinor,
        ...(category ? { categoryId: category.id } : {}),
        ...(input.imageAssetId ? { imageAssetId: input.imageAssetId } : {}),
        translations: {
          create: [
            {
              id: uuidv7(),
              locale: 'ar',
              name: input.nameAr,
              ...(input.descriptionAr ? { description: input.descriptionAr } : {}),
            },
            ...(input.nameHe ? [{ id: uuidv7(), locale: 'he', name: input.nameHe }] : []),
            ...(input.nameEn ? [{ id: uuidv7(), locale: 'en', name: input.nameEn }] : []),
          ],
        },
      },
    });

    await this.audit.record({
      action: 'product.create',
      entityType: 'product',
      entityId: id,
      actorUserId,
      afterState: { slug: input.slug, fromPriceMinor: input.fromPriceMinor },
    });

    return { id };
  }

  async setStatus(id: string, status: 'draft' | 'active' | 'archived', actorUserId: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: { variants: true },
    });
    if (!product) throw AppError.notFound('Product');

    // A product with nothing to buy is a page a supporter arrives at and leaves. Refused
    // rather than allowed and then explained by an empty screen.
    if (status === 'active' && product.variants.filter((v) => v.isActive).length === 0) {
      throw AppError.validation('Add at least one size before putting this on sale.');
    }

    await this.prisma.product.update({ where: { id }, data: { status } });
    await this.audit.record({
      action: 'product.status',
      entityType: 'product',
      entityId: id,
      actorUserId,
      beforeState: { status: product.status },
      afterState: { status },
    });
  }

  /** Add a size or colour, with its opening stock recorded as a `received` movement. */
  async addVariant(
    productId: string,
    input: VariantInput,
    actorUserId: string,
  ): Promise<{ id: string }> {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw AppError.notFound('Product');
    if (input.priceMinor < 0) throw AppError.validation('A price cannot be negative.');
    if (input.openingStock < 0) throw AppError.validation('Opening stock cannot be negative.');

    const clash = await this.prisma.productVariant.findUnique({ where: { sku: input.sku } });
    if (clash) throw AppError.conflict(`SKU ${input.sku} is already in use.`);

    const id = uuidv7();
    await this.prisma.$transaction(async (tx) => {
      await tx.productVariant.create({
        data: {
          id,
          productId,
          sku: input.sku,
          ...(input.size ? { size: input.size } : {}),
          ...(input.colour ? { colour: input.colour } : {}),
          priceMinor: input.priceMinor,
          onHand: input.openingStock,
        },
      });

      // Even the opening figure goes through the ledger. A variant that starts at 40 with no
      // movement explaining where the 40 came from is the first row of a reconciliation
      // nobody can finish.
      if (input.openingStock > 0) {
        await tx.inventoryMovement.create({
          data: {
            id: uuidv7(),
            variantId: id,
            delta: input.openingStock,
            reason: 'received',
            onHandAfter: input.openingStock,
            actorUserId,
            note: 'Opening stock',
          },
        });
      }
    });

    await this.audit.record({
      action: 'product_variant.create',
      entityType: 'product_variant',
      entityId: id,
      actorUserId,
      afterState: { sku: input.sku, priceMinor: input.priceMinor, onHand: input.openingStock },
    });

    return { id };
  }

  /**
   * Move stock.
   *
   * `received` for a delivery, `adjustment` for a shelf count, `returned` for something
   * coming back. There is deliberately no "set to N": the ledger is what reconciles against
   * the shelf, and a figure that arrived without a movement is a figure nobody can explain.
   *
   * The counter and the movement are written in one transaction, and `ck_product_variants_stock`
   * refuses the write if it would take `onHand` below what is reserved — somebody is part-way
   * through paying for those.
   */
  async moveStock(
    variantId: string,
    delta: number,
    reason: 'received' | 'adjustment' | 'returned',
    note: string | undefined,
    actorUserId: string,
  ): Promise<{ onHand: number }> {
    if (!Number.isInteger(delta) || delta === 0) {
      throw AppError.validation('Say how many, up or down.');
    }

    return this.prisma.$transaction(async (tx) => {
      const [locked] = await tx.$queryRaw<{ id: string; on_hand: number; reserved: number }[]>`
        SELECT id, on_hand, reserved FROM product_variants WHERE id = ${variantId}::uuid FOR UPDATE`;
      if (!locked) throw AppError.notFound('Product size');

      const after = locked.on_hand + delta;
      if (after < locked.reserved) {
        throw AppError.conflict(
          `${locked.reserved} of these are reserved by supporters part-way through paying, ` +
            `so stock cannot go below ${locked.reserved}.`,
        );
      }

      await tx.productVariant.update({ where: { id: variantId }, data: { onHand: after } });
      await tx.inventoryMovement.create({
        data: {
          id: uuidv7(),
          variantId,
          delta,
          reason,
          onHandAfter: after,
          actorUserId,
          ...(note ? { note } : {}),
        },
      });

      return { onHand: after };
    });
  }

  /** Orders waiting to be handed over, oldest first — which is the order a counter works in. */
  async pickupQueue() {
    const orders = await this.prisma.order.findMany({
      where: { status: 'paid', fulfilmentStatus: 'awaiting_pickup' },
      orderBy: { createdAt: 'asc' },
      include: {
        items: { include: { productVariant: { include: { product: true } } } },
        user: { select: { email: true, profile: { select: { displayName: true } } } },
      },
    });

    return orders.map((o) => ({
      id: o.id,
      placedAt: o.createdAt.toISOString(),
      totalMinor: o.totalMinor,
      currency: o.currency,
      buyer: o.user.profile?.displayName ?? o.user.email ?? 'Supporter',
      lines: o.items
        .filter((i) => i.productVariant)
        .map((i) => ({
          sku: i.productVariant!.sku,
          size: i.productVariant!.size,
          quantity: i.quantity,
          productSlug: i.productVariant!.product.slug,
        })),
    }));
  }

  /**
   * Hand an order over the counter.
   *
   * Only from `awaiting_pickup`, and the WHERE says so rather than a read first: two staff
   * marking the same order collected must not both succeed, because the second one is a
   * second person walking away with the same shirt.
   */
  async markCollected(orderId: string, actorUserId: string, now = new Date()): Promise<void> {
    const updated = await this.prisma.order.updateMany({
      where: { id: orderId, status: 'paid', fulfilmentStatus: 'awaiting_pickup' },
      data: { fulfilmentStatus: 'collected', collectedAt: now },
    });

    if (updated.count === 0) {
      const order = await this.prisma.order.findUnique({ where: { id: orderId } });
      if (!order) throw AppError.notFound('Order');
      throw AppError.conflict(
        order.fulfilmentStatus === 'collected'
          ? 'That order has already been collected.'
          : 'That order is not ready to hand over.',
      );
    }

    await this.audit.record({
      action: 'order.collected',
      entityType: 'order',
      entityId: orderId,
      actorUserId,
      afterState: { collectedAt: now.toISOString() },
    });
  }
}
