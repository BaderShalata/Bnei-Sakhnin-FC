/**
 * Club shop seed data.
 *
 * Enough to exercise the whole flow: a product with several sizes, one size deliberately down
 * to its last unit so the sold-out path is reachable by hand, and a coupon.
 *
 *   npm run db:seed-shop -w @sakhnin/api
 */
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';

const prisma = new PrismaClient();

const CATEGORIES = [
  { slug: 'kits', ar: 'الأطقم', he: 'ערכות', en: 'Kits' },
  { slug: 'training', ar: 'ملابس التدريب', he: 'ביגוד אימון', en: 'Training' },
  { slug: 'accessories', ar: 'إكسسوارات', he: 'אביזרים', en: 'Accessories' },
];

const PRODUCTS = [
  {
    slug: 'home-shirt-2026',
    category: 'kits',
    ar: 'القميص الأساسي ٢٠٢٦',
    he: 'חולצת בית 2026',
    en: 'Home shirt 2026',
    descriptionAr: 'القميص الرسمي لموسم ٢٠٢٦ بألوان النادي الحمراء.',
    priceMinor: 24_900,
    variants: [
      { size: 'S', stock: 12 },
      { size: 'M', stock: 20 },
      { size: 'L', stock: 15 },
      // Deliberately one, so the sold-out path can be walked by hand rather than only in a
      // test.
      { size: 'XL', stock: 1 },
    ],
  },
  {
    slug: 'away-shirt-2026',
    category: 'kits',
    ar: 'قميص الضيافة ٢٠٢٦',
    he: 'חולצת חוץ 2026',
    en: 'Away shirt 2026',
    priceMinor: 24_900,
    variants: [
      { size: 'M', stock: 10 },
      { size: 'L', stock: 8 },
    ],
  },
  {
    slug: 'club-scarf',
    category: 'accessories',
    ar: 'وشاح النادي',
    he: 'צעיף המועדון',
    en: 'Club scarf',
    descriptionAr: 'وشاح منسوج بألوان بني سخنين.',
    priceMinor: 6_500,
    variants: [{ size: null, stock: 60 }],
  },
];

async function main(): Promise<void> {
  for (const [index, c] of CATEGORIES.entries()) {
    const existing = await prisma.productCategory.findUnique({ where: { slug: c.slug } });
    if (existing) continue;
    await prisma.productCategory.create({
      data: {
        id: randomUUID(),
        slug: c.slug,
        sortOrder: index,
        translations: {
          create: [
            { locale: 'ar', name: c.ar },
            { locale: 'he', name: c.he },
            { locale: 'en', name: c.en },
          ],
        },
      },
    });
  }

  for (const [index, p] of PRODUCTS.entries()) {
    const existing = await prisma.product.findUnique({ where: { slug: p.slug } });
    if (existing) {
      console.log(`  ${p.slug} already exists`);
      continue;
    }

    const category = await prisma.productCategory.findUnique({
      where: { slug: p.category },
    });
    const id = randomUUID();

    await prisma.product.create({
      data: {
        id,
        slug: p.slug,
        // Seeded on sale, unlike the admin default: the point of a seed is to have something
        // to look at.
        status: 'active',
        sortOrder: index,
        fromPriceMinor: p.priceMinor,
        ...(category ? { categoryId: category.id } : {}),
        translations: {
          create: [
            {
              id: randomUUID(),
              locale: 'ar',
              name: p.ar,
              ...(p.descriptionAr ? { description: p.descriptionAr } : {}),
            },
            { id: randomUUID(), locale: 'he', name: p.he },
            { id: randomUUID(), locale: 'en', name: p.en },
          ],
        },
      },
    });

    for (const v of p.variants) {
      const variantId = randomUUID();
      const sku = `${p.slug.toUpperCase().replace(/-/g, '')}-${v.size ?? 'ONE'}`;
      await prisma.productVariant.create({
        data: {
          id: variantId,
          productId: id,
          sku,
          ...(v.size ? { size: v.size } : {}),
          priceMinor: p.priceMinor,
          onHand: v.stock,
        },
      });
      // Through the ledger, like every other stock change. A variant that starts at 40 with
      // nothing explaining where the 40 came from is the first row of a reconciliation
      // nobody can finish.
      await prisma.inventoryMovement.create({
        data: {
          id: randomUUID(),
          variantId,
          delta: v.stock,
          reason: 'received',
          onHandAfter: v.stock,
          note: 'Opening stock (seed)',
        },
      });
    }

    console.log(`  ${p.slug} — ${p.variants.length} sizes, ₪${p.priceMinor / 100}`);
  }

  const code = 'YALLASAKHNIN';
  const coupon = await prisma.coupon.findUnique({ where: { code } });
  if (!coupon) {
    await prisma.coupon.create({
      data: {
        id: randomUUID(),
        code,
        kind: 'percentage',
        value: 15,
        minSpendMinor: 10_000,
        startsAt: new Date(),
        endsAt: new Date(Date.now() + 90 * 86_400_000),
        oncePerUser: true,
      },
    });
    console.log(`  coupon ${code} — 15% off baskets over ₪100`);
  }

  console.log('Shop seeded.');
}

main()
  .catch((e: unknown) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
