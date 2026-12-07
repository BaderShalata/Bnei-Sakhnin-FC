import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { AppError } from '@/shared/errors/error-codes';
import { resolveTranslation } from '../content/locale';
import { MediaService } from '../media/media.service';

export interface VariantView {
  id: string;
  sku: string;
  size: string | null;
  colour: string | null;
  priceMinor: number;
  currency: string;
  /** What a supporter may actually add. Reserved is somebody else's part-finished purchase. */
  available: number;
}

export interface ProductView {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  fromPriceMinor: number;
  currency: string;
  image: { url: string; altText: string | null } | null;
  categorySlug: string | null;
  inStock: boolean;
  variants: VariantView[];
}

type ProductRow = {
  id: string;
  slug: string;
  fromPriceMinor: number;
  currency: string;
  imageAssetId: string | null;
  translations: { locale: string; name: string; description: string | null }[];
  category: { slug: string } | null;
  variants: {
    id: string;
    sku: string;
    size: string | null;
    colour: string | null;
    priceMinor: number;
    currency: string;
    onHand: number;
    reserved: number;
  }[];
};

/**
 * Wear order for garment sizes. Unknown sizes sort after known ones (by SKU, so the order
 * is at least stable), and a null size — a scarf, a mug — is a one-variant product where
 * order cannot matter.
 */
const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL'];
function sizeRank(size: string | null): number {
  if (size === null) return -1;
  const i = SIZE_ORDER.indexOf(size.toUpperCase());
  return i === -1 ? SIZE_ORDER.length : i;
}

const withDetail = {
  translations: true,
  category: { select: { slug: true } },
  variants: {
    where: { isActive: true },
    orderBy: { priceMinor: 'asc' },
  },
} as const;

/**
 * The shop window.
 *
 * Only `active` products, and availability is always `onHand - reserved`. Showing the shelf
 * count would offer the last shirt to a second supporter while the first is entering their
 * card details, and the honest answer at that moment is that it is gone.
 */
@Injectable()
export class CatalogueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: MediaService,
  ) {}

  async list(locale: string, categorySlug?: string): Promise<ProductView[]> {
    const products = await this.prisma.product.findMany({
      where: {
        status: 'active',
        deletedAt: null,
        ...(categorySlug ? { category: { slug: categorySlug } } : {}),
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      include: withDetail,
    });

    return Promise.all(products.map((p) => this.toView(p, locale)));
  }

  async bySlug(slug: string, locale: string): Promise<ProductView> {
    const product = await this.prisma.product.findFirst({
      where: { slug, status: 'active', deletedAt: null },
      include: withDetail,
    });
    if (!product) throw AppError.notFound('Product');
    return this.toView(product, locale);
  }

  async categories(locale: string) {
    const categories = await this.prisma.productCategory.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      include: { translations: true },
    });
    return categories.map((c) => ({
      slug: c.slug,
      name: resolveTranslation(c.translations, locale)?.translation.name ?? c.slug,
    }));
  }

  private async toView(product: ProductRow, locale: string): Promise<ProductView> {
    const resolved = resolveTranslation(product.translations, locale);
    const variants = product.variants
      .map((v) => ({
        id: v.id,
        sku: v.sku,
        size: v.size,
        colour: v.colour,
        priceMinor: v.priceMinor,
        currency: v.currency,
        available: Math.max(0, v.onHand - v.reserved),
      }))
      // Price first (the database's order), then wear order within a price. Every shirt
      // size costs the same, so the price sort alone collapsed to insertion order and the
      // app offered M, S, XL, L — a row a shopper reads twice to find their size.
      .sort(
        (a, b) =>
          a.priceMinor - b.priceMinor ||
          sizeRank(a.size) - sizeRank(b.size) ||
          a.sku.localeCompare(b.sku),
      );

    return {
      id: product.id,
      slug: product.slug,
      name: resolved?.translation.name ?? product.slug,
      description: resolved?.translation.description ?? null,
      fromPriceMinor: product.fromPriceMinor,
      currency: product.currency,
      image: product.imageAssetId
        ? await this.media.resolve(product.imageAssetId, locale)
        : null,
      categorySlug: product.category?.slug ?? null,
      // Computed from the variants rather than stored on the product. A stored flag goes
      // stale the moment somebody buys the last one.
      inStock: variants.some((v) => v.available > 0),
      variants,
    };
  }
}
