import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { AuditService } from '@/shared/audit/audit.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';
import { MediaService } from '../media/media.service';

export interface ProductInput {
  slug: string;
  nameAr: string;
  nameHe?: string;
  nameEn?: string;
  descriptionAr?: string;
  descriptionHe?: string;
  descriptionEn?: string;
  categorySlug?: string;
  fromPriceMinor: number;
  imageAssetId?: string;
}

/**
 * An edit to an existing product. The whole form, every time: an optional field that is
 * missing or blank is cleared, not left as it was. The slug is absent on purpose — it is in
 * links supporters have already shared, so it is fixed once the product exists.
 */
export interface ProductUpdate {
  nameAr: string;
  nameHe?: string | null;
  nameEn?: string | null;
  descriptionAr?: string | null;
  descriptionHe?: string | null;
  descriptionEn?: string | null;
  categorySlug?: string | null;
  fromPriceMinor: number;
  imageAssetId?: string | null;
}

export interface VariantUpdate {
  priceMinor?: number;
  size?: string | null;
  isActive?: boolean;
}

/** Trimmed, with blank meaning absent — which is what an emptied form field means. */
function filled(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

const LOCALE_NAMES = { he: 'Hebrew', en: 'English' } as const;

/**
 * The Hebrew and English rows a form describes.
 *
 * A translation row needs a name; a description on its own has nowhere to live. Refused
 * rather than dropped, because silently discarding a paragraph somebody typed is the worse of
 * the two outcomes.
 */
function secondaryTranslations(input: {
  nameHe?: string | null;
  nameEn?: string | null;
  descriptionHe?: string | null;
  descriptionEn?: string | null;
}): { locale: 'he' | 'en'; name: string; description: string | null }[] {
  const rows: { locale: 'he' | 'en'; name: string; description: string | null }[] = [];
  for (const locale of ['he', 'en'] as const) {
    const name = filled(locale === 'he' ? input.nameHe : input.nameEn);
    const description = filled(locale === 'he' ? input.descriptionHe : input.descriptionEn);
    if (!name && description) {
      throw AppError.validation(
        `A ${LOCALE_NAMES[locale]} description needs a ${LOCALE_NAMES[locale]} name as well.`,
      );
    }
    if (name) rows.push({ locale, name, description });
  }
  return rows;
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
    private readonly media: MediaService,
  ) {}

  async list() {
    const products = await this.prisma.product.findMany({
      where: { deletedAt: null },
      orderBy: [{ status: 'asc' }, { sortOrder: 'asc' }],
      include: { translations: true, variants: true, category: { select: { slug: true } } },
    });

    // Together rather than one await per product: each picture is signed separately.
    const images = await Promise.all(
      products.map((p) =>
        p.imageAssetId ? this.media.resolve(p.imageAssetId, 'ar') : Promise.resolve(null),
      ),
    );

    return products.map((p, index) => {
      const byLocale = (locale: string) => p.translations.find((t) => t.locale === locale);
      const image = images[index];
      return {
        id: p.id,
        slug: p.slug,
        status: p.status,
        name: byLocale('ar')?.name ?? p.slug,
        // Every language as stored, so an editing form opens holding what is actually there
        // rather than the one name the list shows.
        nameAr: byLocale('ar')?.name ?? '',
        nameHe: byLocale('he')?.name ?? null,
        nameEn: byLocale('en')?.name ?? null,
        descriptionAr: byLocale('ar')?.description ?? null,
        descriptionHe: byLocale('he')?.description ?? null,
        descriptionEn: byLocale('en')?.description ?? null,
        // Null when there is none, and also when the stored one is no longer usable — a
        // picture that cannot be shown is not one an editor should think is attached.
        image: p.imageAssetId && image ? { id: p.imageAssetId, ...image } : null,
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
      };
    });
  }

  async create(input: ProductInput, actorUserId: string): Promise<{ id: string }> {
    if (!/^[a-z0-9][a-z0-9-]{1,138}$/.test(input.slug)) {
      throw AppError.validation('The slug must be lowercase letters, numbers and hyphens.');
    }
    if (input.fromPriceMinor < 0) throw AppError.validation('A price cannot be negative.');

    const clash = await this.prisma.product.findUnique({ where: { slug: input.slug } });
    if (clash) {
      // A deleted product keeps its row, and so its slug. Said, because "already exists"
      // about something the shop no longer lists sends the editor looking for it.
      throw AppError.conflict(
        clash.deletedAt
          ? 'A deleted product still holds that slug. Choose another.'
          : 'A product with that slug already exists.',
      );
    }

    const category = input.categorySlug
      ? await this.prisma.productCategory.findUnique({ where: { slug: input.categorySlug } })
      : null;
    const secondary = secondaryTranslations(input);
    const imageAssetId = input.imageAssetId
      ? await this.media.requireReady(input.imageAssetId)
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
        ...(imageAssetId ? { imageAssetId } : {}),
        translations: {
          create: [
            {
              id: uuidv7(),
              locale: 'ar',
              name: input.nameAr,
              ...(input.descriptionAr ? { description: input.descriptionAr } : {}),
            },
            ...secondary.map((t) => ({ id: uuidv7(), ...t })),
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

  /**
   * Edit a product's words, price, category and picture.
   *
   * Full replacement, like the form that sends it: a language whose name was emptied is
   * removed, a cleared description is cleared, and no picture means no picture. Anything less
   * literal would make "I deleted the English name and saved" quietly keep the English name.
   *
   * The price here is the shop-window "from" figure. What a supporter is charged lives on each
   * size, and changes through [updateVariant].
   */
  async update(
    id: string,
    input: ProductUpdate,
    actorUserId: string,
  ): Promise<{ id: string }> {
    const nameAr = filled(input.nameAr);
    if (!nameAr || nameAr.length < 2)
      throw AppError.validation('The Arabic name is required.');
    if (!Number.isInteger(input.fromPriceMinor) || input.fromPriceMinor < 0) {
      throw AppError.validation('A price cannot be negative.');
    }

    const current = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
      include: { translations: true, category: { select: { slug: true } } },
    });
    if (!current) throw AppError.notFound('Product');

    const secondary = secondaryTranslations(input);

    // Refused rather than ignored: an editor who picked a category and saved should not find
    // the product filed under nothing because of a typo nobody mentioned.
    const categorySlug = filled(input.categorySlug);
    let categoryId: string | null = null;
    if (categorySlug) {
      const category = await this.prisma.productCategory.findUnique({
        where: { slug: categorySlug },
        select: { id: true },
      });
      if (!category) throw AppError.validation(`Unknown category "${categorySlug}".`);
      categoryId = category.id;
    }

    const requestedImage = filled(input.imageAssetId);
    const imageAssetId = requestedImage ? await this.media.requireReady(requestedImage) : null;

    const snapshot = (p: {
      fromPriceMinor: number;
      imageAssetId: string | null;
      categorySlug: string | null;
      translations: { locale: string; name: string; description: string | null }[];
    }) => ({
      fromPriceMinor: p.fromPriceMinor,
      imageAssetId: p.imageAssetId,
      categorySlug: p.categorySlug,
      names: Object.fromEntries(p.translations.map((t) => [t.locale, t.name])),
    });

    const translations = [
      { locale: 'ar', name: nameAr, description: filled(input.descriptionAr) },
      ...secondary,
    ];

    await this.prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id },
        data: { fromPriceMinor: input.fromPriceMinor, categoryId, imageAssetId },
      });

      // Replace the set wholesale, so removing a language actually removes it.
      await tx.productTranslation.deleteMany({
        where: { productId: id, locale: { notIn: translations.map((t) => t.locale) } },
      });
      for (const t of translations) {
        await tx.productTranslation.upsert({
          where: { productId_locale: { productId: id, locale: t.locale } },
          update: { name: t.name, description: t.description },
          create: {
            id: uuidv7(),
            productId: id,
            locale: t.locale,
            name: t.name,
            description: t.description,
          },
        });
      }

      await this.audit.record(
        {
          action: 'product.update',
          entityType: 'product',
          entityId: id,
          actorUserId,
          beforeState: snapshot({
            fromPriceMinor: current.fromPriceMinor,
            imageAssetId: current.imageAssetId,
            categorySlug: current.category?.slug ?? null,
            translations: current.translations,
          }),
          afterState: snapshot({
            fromPriceMinor: input.fromPriceMinor,
            imageAssetId,
            categorySlug,
            translations,
          }),
        },
        tx,
      );
    });

    return { id };
  }

  async setStatus(id: string, status: 'draft' | 'active' | 'archived', actorUserId: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
      include: { variants: true },
    });
    if (!product) throw AppError.notFound('Product');

    // A product with nothing to buy is a page a supporter arrives at and leaves. Refused
    // rather than allowed and then explained by an empty screen.
    if (status === 'active' && product.variants.filter((v) => v.isActive).length === 0) {
      throw AppError.validation('Add at least one size before putting this on sale.');
    }

    // Guarded on deleted_at so a status change racing a delete cannot put a deleted product
    // back on sale.
    const changed = await this.prisma.product.updateMany({
      where: { id, deletedAt: null },
      data: { status },
    });
    if (changed.count === 0) throw AppError.notFound('Product');
    await this.audit.record({
      action: 'product.status',
      entityType: 'product',
      entityId: id,
      actorUserId,
      beforeState: { status: product.status },
      afterState: { status },
    });
  }

  /**
   * Delete a product from the shop. It leaves the editorial list, the supporters' shop and
   * every basket-building route, and is archived in the same write so nothing that reads only
   * the status can put it on sale.
   *
   * Never a hard delete. Its variants are what past orders, the pickup counter and the stock
   * ledger point at; removing the row would cascade through the ledger and leave those orders
   * describing items that no longer exist. Order lines carry their own name, size and price,
   * so they read exactly as they did.
   */
  async remove(id: string, actorUserId: string): Promise<{ ok: true }> {
    const current = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
      select: { status: true, slug: true },
    });
    if (!current) throw AppError.notFound('Product');

    await this.prisma.$transaction(async (tx) => {
      const deleted = await tx.product.updateMany({
        where: { id, deletedAt: null },
        data: { deletedAt: new Date(), status: 'archived' },
      });
      // A second delete racing this one: only the first is recorded.
      if (deleted.count === 0) throw AppError.notFound('Product');
      await this.audit.record(
        {
          action: 'product.delete',
          entityType: 'product',
          entityId: id,
          actorUserId,
          beforeState: { status: current.status, slug: current.slug },
          afterState: { status: 'archived' },
        },
        tx,
      );
    });
    return { ok: true };
  }

  /** Add a size or colour, with its opening stock recorded as a `received` movement. */
  async addVariant(
    productId: string,
    input: VariantInput,
    actorUserId: string,
  ): Promise<{ id: string }> {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, deletedAt: null },
    });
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
   * Change a size's price, label, or whether it is offered.
   *
   * Never its stock — that moves through the ledger in [moveStock] and nowhere else. A price
   * change applies to baskets from now on; orders already placed keep the price they were
   * placed at, because each order line carries its own.
   */
  async updateVariant(
    variantId: string,
    input: VariantUpdate,
    actorUserId: string,
  ): Promise<{ id: string }> {
    if (
      input.priceMinor === undefined &&
      input.size === undefined &&
      input.isActive === undefined
    ) {
      throw AppError.validation('Nothing to change.');
    }
    if (
      input.priceMinor !== undefined &&
      (!Number.isInteger(input.priceMinor) || input.priceMinor < 0)
    ) {
      throw AppError.validation('A price cannot be negative.');
    }

    const current = await this.prisma.productVariant.findFirst({
      where: { id: variantId, product: { deletedAt: null } },
      include: { product: { select: { status: true } } },
    });
    if (!current) throw AppError.notFound('Product size');

    // The mirror of setStatus: a product on sale with nothing left to choose is a page a
    // supporter arrives at and leaves. Take it off sale first, or add another size.
    if (input.isActive === false && current.isActive && current.product.status === 'active') {
      const othersOnSale = await this.prisma.productVariant.count({
        where: { productId: current.productId, isActive: true, id: { not: variantId } },
      });
      if (othersOnSale === 0) {
        throw AppError.validation(
          'This is the last size on sale. Take the product off sale first, or add another size.',
        );
      }
    }

    const data = {
      ...(input.priceMinor !== undefined ? { priceMinor: input.priceMinor } : {}),
      ...(input.size !== undefined ? { size: filled(input.size) } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    };

    await this.prisma.productVariant.update({ where: { id: variantId }, data });
    await this.audit.record({
      action: 'product_variant.update',
      entityType: 'product_variant',
      entityId: variantId,
      actorUserId,
      beforeState: {
        priceMinor: current.priceMinor,
        size: current.size,
        isActive: current.isActive,
      },
      afterState: {
        priceMinor: data.priceMinor ?? current.priceMinor,
        size: 'size' in data ? data.size : current.size,
        isActive: data.isActive ?? current.isActive,
      },
    });

    return { id: variantId };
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
        SELECT v.id, v.on_hand, v.reserved
        FROM product_variants v
        JOIN products p ON p.id = v.product_id
        WHERE v.id = ${variantId}::uuid AND p.deleted_at IS NULL
        FOR UPDATE OF v`;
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
