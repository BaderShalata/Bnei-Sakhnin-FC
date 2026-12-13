import 'reflect-metadata';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import { CartService } from './cart.service';
import { CatalogueService } from './catalogue.service';
import { ShopCheckoutService } from './shop-checkout.service';
import { AdminShopService } from './admin-shop.service';
import { MediaService } from '@/modules/media/media.service';
import type { StorageService } from '@/modules/media/storage.service';
import type { PrismaService } from '@/shared/database/prisma.service';
import type { MembershipService } from '@/modules/membership/membership.service';
import { NO_MEMBERSHIP } from '@/modules/membership/benefits';
import type { AuditService } from '@/shared/audit/audit.service';
import { PERMISSIONS_KEY } from '@/shared/authz/authz.decorators';
import { PERMISSIONS, ROLE_DEFINITIONS } from '@/shared/authz/permissions';
import { CheckoutService } from '@/modules/ticketing/checkout.service';
import type { InventoryService } from '@/modules/ticketing/inventory.service';
import { AdminShopController } from './admin-shop.controller';

/**
 * A stub membership service. These suites are about the behaviour under test, not about
 * membership — a real one would make every expectation depend on a tier configuration that
 * has nothing to do with what is being asserted.
 */
const noMembership = {
  benefitsFor: () => Promise.resolve(NO_MEMBERSHIP),
} as unknown as MembershipService;

/**
 * The shop, against a real database.
 *
 * The acceptance criteria that matter here are all about concurrency and about not trusting a
 * client: overselling the last unit must be impossible, a tampered price or coupon must be
 * rejected, and a guest basket must merge without duplication or loss. Each of those passes
 * trivially when tested sequentially — the concurrent version is the only one that means
 * anything.
 */
const audit = { record: () => Promise.resolve() } as unknown as AuditService;
const db = prisma as unknown as PrismaService;

const carts = () => new CartService(db);
const checkout = () => new ShopCheckoutService(db, carts(), audit, noMembership);
/**
 * The real media service, over storage that only signs. Whether a picture may be attached is
 * a database question, so it is asked of the database; signing a URL needs a bucket, and what
 * the URL looks like is not what these tests are about.
 */
const storage = {
  signedDownloadUrl: (key: string) => Promise.resolve(`https://storage.test/${key}`),
} as unknown as StorageService;
const media = new MediaService(db, storage, audit);
const admin = () => new AdminShopService(db, audit, media);

const users: string[] = [];
const products: string[] = [];
const coupons: string[] = [];
const orders: string[] = [];
const assets: string[] = [];

/**
 * Probe data is **neutralised, not deleted** — the same rule the audit log already forced on
 * probe users, now for the same reason on stock.
 *
 * `inventory_movements` is append-only at the database, so a DELETE is refused and a cascade
 * from `product_variants` is refused with it. That is the ledger working: a shop's stock
 * history is not something a cleanup routine should be able to remove. So probe products are
 * archived and their variants deactivated and zeroed, which leaves the shop looking exactly as
 * it did before while keeping the history that explains it.
 */
afterAll(async () => {
  if (orders.length) {
    await prisma.couponRedemption.deleteMany({ where: { orderId: { in: orders } } });
    await prisma.orderItem.deleteMany({ where: { orderId: { in: orders } } });
    await prisma.payment.deleteMany({ where: { orderId: { in: orders } } });
    // Orders that moved stock cannot be deleted at all — the ledger's foreign key is
    // RESTRICT. None of these did, because that only happens on payment capture.
    await prisma.order.deleteMany({ where: { id: { in: orders } } });
  }
  if (products.length) {
    const variants = await prisma.productVariant.findMany({
      where: { productId: { in: products } },
      select: { id: true, _count: { select: { movements: true } } },
    });
    const ids = variants.map((v) => v.id);
    await prisma.cartItem.deleteMany({ where: { variantId: { in: ids } } });
    await prisma.orderItem.deleteMany({ where: { productVariantId: { in: ids } } });

    // A variant with no stock movement can go entirely — nothing points at it and nothing
    // is being remembered. One that has moved stock cannot: deleting it cascades into the
    // append-only ledger, which refuses. Those are neutralised instead.
    //
    // Splitting the two matters. Archiving everything would leave the development database
    // accumulating probe products for ever — 163 of them had already built up from the runs
    // whose cleanup died before this distinction existed.
    const disposable = variants.filter((v) => v._count.movements === 0).map((v) => v.id);
    const permanent = ids.filter((id) => !disposable.includes(id));

    if (disposable.length) {
      await prisma.productVariant.deleteMany({ where: { id: { in: disposable } } });
    }
    if (permanent.length) {
      await prisma.productVariant.updateMany({
        where: { id: { in: permanent } },
        data: { isActive: false, reserved: 0, onHand: 0 },
      });
    }

    const stillHasVariants = await prisma.productVariant.findMany({
      where: { productId: { in: products } },
      select: { productId: true },
    });
    const keep = new Set(stillHasVariants.map((v) => v.productId));

    await prisma.product.deleteMany({
      where: { id: { in: products.filter((id) => !keep.has(id)) } },
    });
    // Deleted as well as archived, so a kept probe leaves the admin list too.
    await prisma.product.updateMany({
      where: { id: { in: [...keep] } },
      data: { status: 'archived', deletedAt: new Date() },
    });
  }
  if (assets.length) {
    await prisma.mediaAsset.deleteMany({ where: { id: { in: assets } } });
  }
  if (coupons.length) {
    await prisma.couponRedemption.deleteMany({ where: { couponId: { in: coupons } } });
    await prisma.coupon.deleteMany({ where: { id: { in: coupons } } });
  }
  if (users.length) {
    await prisma.cart.deleteMany({ where: { userId: { in: users } } });
    await prisma.user.updateMany({
      where: { id: { in: users } },
      data: { status: 'suspended', passwordHash: '$argon2id$disabled-probe-account' },
    });
  }
  await closeDatabase();
});

async function shopper(): Promise<string> {
  const id = randomUUID();
  await prisma.user.create({
    data: { id, email: `shop-probe-${id}@sakhnin.test`, passwordHash: '$argon2id$x' },
  });
  users.push(id);
  return id;
}

async function shirt(stock: number, priceMinor = 24_900): Promise<{ variantId: string }> {
  const productId = randomUUID();
  const variantId = randomUUID();
  await prisma.product.create({
    data: {
      id: productId,
      slug: `probe-shirt-${productId.slice(0, 8)}`,
      status: 'active',
      fromPriceMinor: priceMinor,
      translations: {
        create: [{ id: randomUUID(), locale: 'ar', name: 'قميص' }],
      },
      variants: {
        create: [
          {
            id: variantId,
            sku: `PROBE-${variantId.slice(0, 8)}`,
            size: 'M',
            priceMinor,
            onHand: stock,
          },
        ],
      },
    },
  });
  products.push(productId);
  return { variantId };
}

async function coupon(
  over: Record<string, unknown> = {},
): Promise<{ id: string; code: string }> {
  const id = randomUUID();
  const code = `PROBE${id.slice(0, 6).toUpperCase()}`;
  await prisma.coupon.create({
    data: {
      id,
      code,
      kind: 'percentage',
      value: 10,
      startsAt: new Date(Date.now() - 3_600_000),
      endsAt: new Date(Date.now() + 3_600_000),
      ...over,
    },
  });
  coupons.push(id);
  return { id, code };
}

const key = () => `probe-${randomUUID()}`;
const remember = <T extends { orderId: string }>(result: T): T => {
  orders.push(result.orderId);
  return result;
};

let cart: CartService;
beforeEach(() => {
  cart = carts();
});

describe('the basket', () => {
  it('adds a line and prices it from the catalogue', async () => {
    const user = await shopper();
    const { variantId } = await shirt(10);

    const view = await cart.add({ userId: user }, variantId, 2, 'ar');

    expect(view.lines).toHaveLength(1);
    expect(view.subtotalMinor).toBe(49_800);
  });

  it('increments rather than duplicating a line', async () => {
    // `cart_items` has a unique index on (cart, variant) precisely so a basket cannot show
    // the same shirt twice and total them separately.
    const user = await shopper();
    const { variantId } = await shirt(10);

    await cart.add({ userId: user }, variantId, 1, 'ar');
    const view = await cart.add({ userId: user }, variantId, 2, 'ar');

    expect(view.lines).toHaveLength(1);
    expect(view.lines[0]?.quantity).toBe(3);
  });

  it('refuses to hold more than exists, counting what is already in the basket', async () => {
    // Against the resulting quantity, not the increment — otherwise adding one at a time
    // walks straight past the limit.
    const user = await shopper();
    const { variantId } = await shirt(2);

    await cart.add({ userId: user }, variantId, 2, 'ar');

    await expect(cart.add({ userId: user }, variantId, 1, 'ar')).rejects.toThrow(
      /2 left|sold out/i,
    );
  });

  it('reserves nothing', async () => {
    // A basket somebody abandoned three weeks ago must not be holding the last shirt.
    const user = await shopper();
    const { variantId } = await shirt(5);

    await cart.add({ userId: user }, variantId, 5, 'ar');

    const variant = await prisma.productVariant.findUnique({ where: { id: variantId } });
    expect(variant?.reserved).toBe(0);
  });
});

describe('merging a guest basket on sign-in', () => {
  it('sums quantities rather than replacing them', async () => {
    // Somebody who put a shirt in the basket on the bus and then signed in should not find
    // it gone, and should not end up with two lines for it either.
    const user = await shopper();
    const { variantId } = await shirt(10);
    const guestToken = randomUUID();

    await cart.add({ userId: user }, variantId, 1, 'ar');
    await cart.add({ guestToken }, variantId, 2, 'ar');

    const merged = await cart.merge(guestToken, user, 'ar');

    expect(merged.lines).toHaveLength(1);
    expect(merged.lines[0]?.quantity).toBe(3);
  });

  it('clamps to stock instead of losing the whole basket', async () => {
    // Refusing the merge because one shirt sold out would lose the rest, and the supporter
    // did nothing wrong.
    const user = await shopper();
    const { variantId } = await shirt(2);
    const guestToken = randomUUID();

    await cart.add({ userId: user }, variantId, 2, 'ar');
    await prisma.cartItem.updateMany({ where: { variantId }, data: { quantity: 2 } });
    await cart.add({ guestToken }, variantId, 2, 'ar');

    const merged = await cart.merge(guestToken, user, 'ar');

    expect(merged.lines[0]?.quantity).toBe(2);
  });

  it('deletes the guest basket afterwards', async () => {
    // The token lives in the app's storage. Leaving the basket reachable through it means a
    // supporter can still be looking at a basket they believe they have signed into.
    const user = await shopper();
    const { variantId } = await shirt(10);
    const guestToken = randomUUID();
    await cart.add({ guestToken }, variantId, 1, 'ar');

    await cart.merge(guestToken, user, 'ar');

    expect(await prisma.cart.findUnique({ where: { guestToken } })).toBeNull();
  });

  it('treats nothing to merge as a success', async () => {
    // Called on every sign-in. A supporter who never shopped as a guest is the ordinary case.
    const user = await shopper();

    await expect(cart.merge(randomUUID(), user, 'ar')).resolves.toBeTruthy();
  });
});

describe('checkout', () => {
  it('prices from the catalogue and reserves the stock', async () => {
    const user = await shopper();
    const { variantId } = await shirt(10);
    await cart.add({ userId: user }, variantId, 2, 'ar');

    const result = remember(await checkout().checkout(user, key(), undefined, 'ar'));

    expect(result.totalMinor).toBe(49_800);
    const variant = await prisma.productVariant.findUnique({ where: { id: variantId } });
    expect(variant?.reserved).toBe(2);
    // Reserved, not sold. The shelf still has ten until the payment lands.
    expect(variant?.onHand).toBe(10);
  });

  it('empties the basket', async () => {
    const user = await shopper();
    const { variantId } = await shirt(10);
    await cart.add({ userId: user }, variantId, 1, 'ar');

    remember(await checkout().checkout(user, key(), undefined, 'ar'));

    const view = await cart.view({ userId: user }, 'ar');
    expect(view.lines).toHaveLength(0);
  });

  it('returns the original order when the key is replayed', async () => {
    // Double-tapping "pay" on a slow connection is ordinary. A second order is a second
    // charge.
    const user = await shopper();
    const { variantId } = await shirt(10);
    await cart.add({ userId: user }, variantId, 1, 'ar');
    const idempotencyKey = key();

    const first = remember(await checkout().checkout(user, idempotencyKey, undefined, 'ar'));
    const second = await checkout().checkout(user, idempotencyKey, undefined, 'ar');

    expect(second.orderId).toBe(first.orderId);
    const variant = await prisma.productVariant.findUnique({ where: { id: variantId } });
    // And the replay reserved nothing extra.
    expect(variant?.reserved).toBe(1);
  });

  it('refuses somebody else’s idempotency key', async () => {
    const mine = await shopper();
    const theirs = await shopper();
    const { variantId } = await shirt(10);
    await cart.add({ userId: mine }, variantId, 1, 'ar');
    const shared = key();
    remember(await checkout().checkout(mine, shared, undefined, 'ar'));

    // Answering would disclose another supporter's order.
    await expect(checkout().checkout(theirs, shared, undefined, 'ar')).rejects.toThrow();
  });

  it('refuses an empty basket', async () => {
    const user = await shopper();

    await expect(checkout().checkout(user, key(), undefined, 'ar')).rejects.toThrow(/empty/i);
  });
});

describe('the last one', () => {
  it('cannot be sold twice, however simultaneous the two supporters are', async () => {
    // The acceptance criterion, and the only version of this test worth having. The
    // sequential version passes against a broken check-then-write.
    const one = await shopper();
    const two = await shopper();
    const { variantId } = await shirt(1);

    await cart.add({ userId: one }, variantId, 1, 'ar');
    await cart.add({ userId: two }, variantId, 1, 'ar');

    const results = await Promise.allSettled([
      checkout().checkout(one, key(), undefined, 'ar'),
      checkout().checkout(two, key(), undefined, 'ar'),
    ]);

    const won = results.filter((r) => r.status === 'fulfilled');
    const lost = results.filter((r) => r.status === 'rejected');

    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);

    for (const r of won) {
      if (r.status === 'fulfilled') orders.push(r.value.orderId);
    }

    const variant = await prisma.productVariant.findUnique({ where: { id: variantId } });
    expect(variant?.reserved).toBe(1);
    // The invariant the CHECK constraint exists for.
    expect(variant!.reserved).toBeLessThanOrEqual(variant!.onHand);
  });

  it('tells the supporter who lost, rather than showing them a 500', async () => {
    // What `FOR UPDATE` actually buys, and it is not the guarantee — `ck_product_variants_stock`
    // already refuses the second write, so exactly one supporter wins with or without the
    // lock. What the lock buys is the *answer*. Without it the loser's transaction reads a
    // stale count, proceeds, and dies on the constraint: a raw database error, which reaches
    // the app as "something went wrong" at the moment somebody is trying to give the club
    // money.
    //
    // Two concurrent calls do not reliably overlap — the first usually finishes before the
    // second reaches its SELECT, which is why an ordinary race test passes against a missing
    // lock. So the contention is arranged rather than hoped for: a transaction takes the row
    // lock, the checkout runs into it, and only then does the holder consume the last one.
    const user = await shopper();
    const { variantId } = await shirt(1);
    await cart.add({ userId: user }, variantId, 1, 'ar');

    let release!: () => void;
    const holdUntil = new Promise<void>((resolve) => {
      release = resolve;
    });

    const holder = prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM product_variants WHERE id = ${variantId}::uuid FOR UPDATE`;
        await holdUntil;
        await tx.productVariant.update({
          where: { id: variantId },
          data: { reserved: { increment: 1 } },
        });
      },
      { timeout: 20_000 },
    );

    const attempt = checkout().checkout(user, key(), undefined, 'ar');
    // Long enough for the checkout to reach the lock and block on it.
    await new Promise((resolve) => setTimeout(resolve, 250));
    release();
    await holder;

    await expect(attempt).rejects.toThrow(/sold out|left of/i);
  });

  it('is refused by the database even if a service ever gets it wrong', async () => {
    // ck_product_variants_stock. The service check is the message; this is the guarantee.
    const { variantId } = await shirt(1);

    await expect(
      prisma.productVariant.update({
        where: { id: variantId },
        data: { reserved: 2 },
      }),
    ).rejects.toThrow();
  });
});

describe('coupons', () => {
  it('takes the discount off the total', async () => {
    const user = await shopper();
    const { variantId } = await shirt(10, 10_000);
    await cart.add({ userId: user }, variantId, 1, 'ar');
    const code = (await coupon({ value: 25 })).code;

    const result = remember(await checkout().checkout(user, key(), code, 'ar'));

    expect(result.subtotalMinor).toBe(10_000);
    expect(result.discountMinor).toBe(2_500);
    expect(result.totalMinor).toBe(7_500);
  });

  it('refuses a second use by the same supporter', async () => {
    // The authoritative rule is a unique index on (coupon, user), not a read-then-write.
    const user = await shopper();
    const { variantId } = await shirt(10, 10_000);
    const code = (await coupon()).code;

    await cart.add({ userId: user }, variantId, 1, 'ar');
    remember(await checkout().checkout(user, key(), code, 'ar'));

    await cart.add({ userId: user }, variantId, 1, 'ar');
    await expect(checkout().checkout(user, key(), code, 'ar')).rejects.toThrow(
      /already used/i,
    );
  });

  it('hands out the last one exactly once under concurrency', async () => {
    // Two supporters, one remaining redemption. A read-then-write loses this every time.
    const one = await shopper();
    const two = await shopper();
    const { variantId } = await shirt(10, 10_000);
    const code = (await coupon({ maxRedemptions: 1, oncePerUser: false })).code;

    await cart.add({ userId: one }, variantId, 1, 'ar');
    await cart.add({ userId: two }, variantId, 1, 'ar');

    const results = await Promise.allSettled([
      checkout().checkout(one, key(), code, 'ar'),
      checkout().checkout(two, key(), code, 'ar'),
    ]);
    for (const r of results) {
      if (r.status === 'fulfilled') orders.push(r.value.orderId);
    }

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  });

  it('refuses a basket below the minimum', async () => {
    const user = await shopper();
    const { variantId } = await shirt(10, 5_000);
    await cart.add({ userId: user }, variantId, 1, 'ar');
    const code = (await coupon({ minSpendMinor: 20_000 })).code;

    await expect(checkout().checkout(user, key(), code, 'ar')).rejects.toThrow(/₪200/);
  });

  it('refuses an expired code', async () => {
    const user = await shopper();
    const { variantId } = await shirt(10);
    await cart.add({ userId: user }, variantId, 1, 'ar');
    const code = (
      await coupon({
        startsAt: new Date(Date.now() - 7_200_000),
        endsAt: new Date(Date.now() - 3_600_000),
      })
    ).code;

    await expect(checkout().checkout(user, key(), code, 'ar')).rejects.toThrow(/expired/i);
  });

  it('says the same thing about an unknown code as about a disabled one', async () => {
    // Anything else lets somebody enumerate the club's campaigns by trying codes.
    const user = await shopper();
    const { variantId } = await shirt(10);
    await cart.add({ userId: user }, variantId, 1, 'ar');
    const disabled = (await coupon({ isActive: false })).code;

    const unknownError = await checkout()
      .checkout(user, key(), 'NOSUCHCODE', 'ar')
      .catch((e: Error) => e.message);
    const disabledError = await checkout()
      .checkout(user, key(), disabled, 'ar')
      .catch((e: Error) => e.message);

    expect(unknownError).toBe(disabledError);
  });
});

describe('stock movements', () => {
  it('records opening stock rather than letting a number appear', async () => {
    // A variant that starts at 40 with no movement explaining where the 40 came from is the
    // first row of a reconciliation nobody can finish.
    const user = await shopper();
    const productId = randomUUID();
    await prisma.product.create({
      data: {
        id: productId,
        slug: `probe-scarf-${productId.slice(0, 8)}`,
        fromPriceMinor: 5_000,
        translations: { create: [{ id: randomUUID(), locale: 'ar', name: 'وشاح' }] },
      },
    });
    products.push(productId);

    const { id } = await admin().addVariant(
      productId,
      { sku: `SCARF-${productId.slice(0, 8)}`, priceMinor: 5_000, openingStock: 40 },
      user,
    );

    const movements = await prisma.inventoryMovement.findMany({ where: { variantId: id } });
    expect(movements).toHaveLength(1);
    expect(movements[0]?.delta).toBe(40);
    expect(movements[0]?.onHandAfter).toBe(40);
  });

  it('cannot be edited or deleted afterwards', async () => {
    // Append-only at the database, like the loyalty ledger. When the ledger and the shelf
    // disagree, the ledger is the only thing that can say when they started to.
    const user = await shopper();
    const { variantId } = await shirt(10);
    await admin().moveStock(variantId, 5, 'received', 'A delivery', user);
    const movement = await prisma.inventoryMovement.findFirst({ where: { variantId } });

    await expect(
      prisma.inventoryMovement.update({
        where: { id: movement!.id },
        data: { delta: 500 },
      }),
    ).rejects.toThrow(/append-only/i);
  });

  it('refuses to take stock below what is reserved', async () => {
    // Somebody is part-way through paying for those.
    const user = await shopper();
    const { variantId } = await shirt(5);
    await cart.add({ userId: user }, variantId, 3, 'ar');
    remember(await checkout().checkout(user, key(), undefined, 'ar'));

    await expect(
      admin().moveStock(variantId, -4, 'adjustment', 'Counted', user),
    ).rejects.toThrow(/reserved/i);
  });

  it('allows an adjustment down to exactly what is reserved', async () => {
    const user = await shopper();
    const { variantId } = await shirt(5);
    await cart.add({ userId: user }, variantId, 3, 'ar');
    remember(await checkout().checkout(user, key(), undefined, 'ar'));

    await expect(
      admin().moveStock(variantId, -2, 'adjustment', 'Counted the shelf', user),
    ).resolves.toEqual({ onHand: 3 });
  });
});

describe('the shop window', () => {
  it('offers sizes in wear order, not insertion order', async () => {
    // Deliberately scrambled, all at one price — the exact case where the database's
    // price ordering has nothing to say and the app used to show M, S, XL, L.
    const productId = randomUUID();
    await prisma.product.create({
      data: {
        id: productId,
        slug: `probe-sizes-${productId.slice(0, 8)}`,
        status: 'active',
        fromPriceMinor: 24_900,
        translations: { create: [{ id: randomUUID(), locale: 'ar', name: 'قميص' }] },
        variants: {
          create: ['M', 'S', 'XL', 'L'].map((size) => ({
            id: randomUUID(),
            sku: `PROBE-${size}-${productId.slice(0, 8)}`,
            size,
            priceMinor: 24_900,
            onHand: 5,
          })),
        },
      },
    });
    products.push(productId);

    // Media is only consulted for products with an image, and this probe has none.
    const catalogue = new CatalogueService(db, undefined as unknown as MediaService);
    const view = await catalogue.bySlug(`probe-sizes-${productId.slice(0, 8)}`, 'ar');
    expect(view.variants.map((v) => v.size)).toEqual(['S', 'M', 'L', 'XL']);
  });
});

async function picture(status: 'ready' | 'pending' = 'ready'): Promise<string> {
  const id = randomUUID();
  await prisma.mediaAsset.create({
    data: {
      id,
      storageKey: `probe/shop-${id}.jpg`,
      status,
      declaredMimeType: 'image/jpeg',
      altTextAr: 'صورة القميص',
    },
  });
  assets.push(id);
  return id;
}

async function draftProduct(): Promise<string> {
  const slug = `probe-edit-${randomUUID().slice(0, 8)}`;
  const { id } = await admin().create(
    {
      slug,
      nameAr: 'قميص قديم',
      nameHe: 'חולצה ישנה',
      nameEn: 'Old shirt',
      descriptionAr: 'وصف قديم',
      descriptionEn: 'Old description',
      fromPriceMinor: 10_000,
      imageAssetId: await picture(),
    },
    randomUUID(),
  );
  products.push(id);
  return id;
}

const row = async (id: string) => {
  const found = (await admin().list()).find((p) => p.id === id);
  if (!found) throw new Error(`product ${id} missing from the admin list`);
  return found;
};

describe('editing a product', () => {
  it('lists every language and the picture, so a form opens holding what is there', async () => {
    const id = await draftProduct();

    expect(await row(id)).toMatchObject({
      name: 'قميص قديم',
      nameAr: 'قميص قديم',
      nameHe: 'חולצה ישנה',
      nameEn: 'Old shirt',
      descriptionAr: 'وصف قديم',
      descriptionHe: null,
      descriptionEn: 'Old description',
      image: {
        url: expect.stringMatching(/^https:\/\/storage\.test\//),
        altText: 'صورة القميص',
      },
    });
  });

  it('replaces the words, price and picture as a whole, clearing what was left out', async () => {
    const id = await draftProduct();
    const replacement = await picture();

    await admin().update(
      id,
      {
        nameAr: 'قميص جديد',
        nameHe: '   ',
        nameEn: 'New shirt',
        descriptionEn: 'Fresh',
        fromPriceMinor: 12_900,
        imageAssetId: replacement,
      },
      randomUUID(),
    );

    const after = await row(id);
    expect(after).toMatchObject({
      nameAr: 'قميص جديد',
      nameHe: null, // blanked, so the Hebrew row is gone rather than kept
      nameEn: 'New shirt',
      descriptionAr: null, // left out, so cleared
      descriptionEn: 'Fresh',
      fromPriceMinor: 12_900,
      image: { id: replacement },
    });
    expect(
      await prisma.productTranslation.count({ where: { productId: id, locale: 'he' } }),
    ).toBe(0);

    await admin().update(id, { nameAr: 'قميص جديد', fromPriceMinor: 12_900 }, randomUUID());
    expect((await row(id)).image).toBeNull();
  });

  it('refuses a picture that has not been confirmed, and changes nothing', async () => {
    const id = await draftProduct();
    const before = await row(id);

    await expect(
      admin().update(
        id,
        { nameAr: 'قميص جديد', fromPriceMinor: 1, imageAssetId: await picture('pending') },
        randomUUID(),
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(await row(id)).toMatchObject({ nameAr: before.nameAr, fromPriceMinor: 10_000 });
  });

  it('refuses a description in a language with no name, rather than dropping it', async () => {
    const id = await draftProduct();

    await expect(
      admin().update(
        id,
        { nameAr: 'قميص', descriptionHe: 'תיאור', fromPriceMinor: 1 },
        randomUUID(),
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('answers an unknown product with not-found', async () => {
    await expect(
      admin().update(randomUUID(), { nameAr: 'قميص', fromPriceMinor: 1 }, randomUUID()),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('editing a size', () => {
  it('changes the price and label without touching stock', async () => {
    const { variantId } = await shirt(7, 24_900);

    await admin().updateVariant(variantId, { priceMinor: 19_900, size: 'XL' }, randomUUID());

    const variant = await prisma.productVariant.findUniqueOrThrow({
      where: { id: variantId },
    });
    expect(variant).toMatchObject({
      priceMinor: 19_900,
      size: 'XL',
      onHand: 7,
      isActive: true,
    });
    expect(await prisma.inventoryMovement.count({ where: { variantId } })).toBe(0);
  });

  it('will not take the last size of a product on sale off sale', async () => {
    const { variantId } = await shirt(3);

    await expect(
      admin().updateVariant(variantId, { isActive: false }, randomUUID()),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('refuses an empty change', async () => {
    const { variantId } = await shirt(3);

    await expect(admin().updateVariant(variantId, {}, randomUUID())).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
  });
});

describe('who may delete a product', () => {
  it('the route asks for product.manage', () => {
    const method = Object.getOwnPropertyDescriptor(AdminShopController.prototype, 'remove')
      ?.value as object;
    expect(Reflect.getMetadata(PERMISSIONS_KEY, method)).toEqual([PERMISSIONS.PRODUCT_MANAGE]);
  });

  it('the shop team may; a content editor is refused (403)', () => {
    const holds = (role: string) =>
      ROLE_DEFINITIONS.find((r) => r.key === role)?.permissions.includes(
        PERMISSIONS.PRODUCT_MANAGE,
      );

    expect(holds('store_manager')).toBe(true);
    expect(holds('club_admin')).toBe(true);
    expect(holds('super_admin')).toBe(true);
    expect(holds('content_editor')).toBe(false);
  });
});

describe('deleting a product', () => {
  const recorded: { action: string; entityId?: string }[] = [];
  const watched = () =>
    new AdminShopService(
      db,
      {
        record: (entry: { action: string; entityId?: string }) => {
          recorded.push(entry);
          return Promise.resolve();
        },
      } as unknown as AuditService,
      media,
    );
  const catalogue = () => new CatalogueService(db, media);

  async function onSale(
    stock = 10,
  ): Promise<{ productId: string; variantId: string; slug: string }> {
    const { variantId } = await shirt(stock);
    const variant = await prisma.productVariant.findUniqueOrThrow({
      where: { id: variantId },
      include: { product: { select: { id: true, slug: true } } },
    });
    return { productId: variant.product.id, variantId, slug: variant.product.slug };
  }

  it('is in the shop and the admin list before it is deleted, so the checks are not vacuous', async () => {
    const { productId, slug } = await onSale();

    expect((await admin().list()).some((p) => p.id === productId)).toBe(true);
    expect((await catalogue().list('ar')).some((p) => p.slug === slug)).toBe(true);
    await expect(catalogue().bySlug(slug, 'ar')).resolves.toMatchObject({ slug });
  });

  it('leaves the admin list and the shop window, archived in the same write', async () => {
    const { productId, slug } = await onSale();

    await expect(watched().remove(productId, randomUUID())).resolves.toEqual({ ok: true });

    expect((await admin().list()).some((p) => p.id === productId)).toBe(false);
    expect((await catalogue().list('ar')).some((p) => p.slug === slug)).toBe(false);
    await expect(catalogue().bySlug(slug, 'ar')).rejects.toMatchObject({ code: 'NOT_FOUND' });

    const row = await prisma.product.findUniqueOrThrow({ where: { id: productId } });
    expect(row.status).toBe('archived');
    expect(row.deletedAt).toBeInstanceOf(Date);
  });

  it('answers every product, size and stock route with not-found', async () => {
    const { productId, variantId } = await onSale();
    const actor = randomUUID();
    await admin().remove(productId, actor);

    await expect(
      admin().update(productId, { nameAr: 'قميص', fromPriceMinor: 1 }, actor),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(admin().setStatus(productId, 'active', actor)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await expect(
      admin().addVariant(
        productId,
        { sku: `PROBE-${randomUUID().slice(0, 8)}`, priceMinor: 1, openingStock: 0 },
        actor,
      ),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(
      admin().updateVariant(variantId, { priceMinor: 1 }, actor),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(
      admin().moveStock(variantId, 1, 'received', undefined, actor),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('cannot be added to a basket', async () => {
    const user = await shopper();
    const { productId, variantId } = await onSale();
    await admin().remove(productId, randomUUID());

    await expect(cart.add({ userId: user }, variantId, 1, 'ar')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('cannot be bought from a basket that already held it', async () => {
    // The basket outlived the shop window. It shows the line at nothing available, and
    // checkout refuses it by name rather than selling something the club withdrew.
    const user = await shopper();
    const { productId, variantId } = await onSale();
    await cart.add({ userId: user }, variantId, 1, 'ar');
    await admin().remove(productId, randomUUID());

    const view = await cart.view({ userId: user }, 'ar');
    expect(view.lines[0]).toMatchObject({ variantId, available: 0 });
    expect(view.needsAttention).toBe(true);

    await expect(checkout().checkout(user, key(), undefined, 'ar')).rejects.toThrow(
      /no longer on sale/i,
    );
    const variant = await prisma.productVariant.findUniqueOrThrow({
      where: { id: variantId },
    });
    expect(variant.reserved).toBe(0);
  });

  it('is dropped, not carried over, when a guest basket merges', async () => {
    const user = await shopper();
    const { productId, variantId } = await onSale();
    const guestToken = randomUUID();
    await cart.add({ guestToken }, variantId, 1, 'ar');
    await admin().remove(productId, randomUUID());

    const view = await cart.merge(guestToken, user, 'ar');

    expect(view.lines.some((l) => l.variantId === variantId)).toBe(false);
  });

  it('leaves an order that contains it readable, at the counter and to the supporter', async () => {
    const user = await shopper();
    const { productId, variantId, slug } = await onSale();
    await cart.add({ userId: user }, variantId, 2, 'ar');
    const order = remember(await checkout().checkout(user, key(), undefined, 'ar'));
    // As if the payment had landed: the state the pickup counter lists. Set directly, so no
    // stock moves and the order can still be cleaned up.
    await prisma.order.update({
      where: { id: order.orderId },
      data: { status: 'paid', fulfilmentStatus: 'awaiting_pickup' },
    });

    await admin().remove(productId, randomUUID());

    const queued = (await admin().pickupQueue()).find((o) => o.id === order.orderId);
    expect(queued?.lines).toEqual([
      expect.objectContaining({ productSlug: slug, size: 'M', quantity: 2 }),
    ]);

    const tickets = new CheckoutService(
      db,
      undefined as unknown as InventoryService,
      audit,
      noMembership,
    );
    await expect(tickets.describe(order.orderId)).resolves.toMatchObject({
      orderId: order.orderId,
      totalMinor: order.totalMinor,
    });
    const item = await prisma.orderItem.findFirstOrThrow({
      where: { orderId: order.orderId },
    });
    expect(item.productVariantId).toBe(variantId);
  });

  it('answers a second delete with not-found, and records only the first', async () => {
    const { productId } = await onSale();
    const actor = randomUUID();

    await watched().remove(productId, actor);
    await expect(watched().remove(productId, actor)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });

    expect(
      recorded.filter((e) => e.action === 'product.delete' && e.entityId === productId),
    ).toHaveLength(1);
  });

  it('answers an unknown product with not-found', async () => {
    await expect(admin().remove(randomUUID(), randomUUID())).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });
});
