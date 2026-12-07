import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '@/shared/database/prisma.service';
import { AuditService } from '@/shared/audit/audit.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';
import { MockPaymentProvider } from '../ticketing/payment-provider';
import { MembershipService } from '../membership/membership.service';
import { memberDiscount } from '../membership/benefits';
import { CartService } from './cart.service';
import { checkCoupon, discountFor, refusalMessage, type CouponTerms } from './pricing';

export interface ShopCheckoutResult {
  orderId: string;
  subtotalMinor: number;
  discountMinor: number;
  totalMinor: number;
  currency: string;
  redirectUrl: string;
  status: string;
}

/**
 * Buying what is in the basket.
 *
 * Built on the Phase 4 payment path rather than beside it, and that is the main design
 * decision here. Server-side pricing, an idempotent checkout keyed on a header, and a webhook
 * that is the thing which actually sells — all of it was proved once for tickets, and a second
 * implementation would be a second place for a double charge to live. Orders carry both kinds
 * of line; `ck_order_items_subject` makes sure each line is exactly one of them.
 *
 * Stock is reserved here and only here. A basket does not hold anything: somebody who left a
 * shirt in a cart three weeks ago must not be holding the last one.
 */
@Injectable()
export class ShopCheckoutService {
  private readonly logger = new Logger(ShopCheckoutService.name);
  private readonly provider = new MockPaymentProvider(
    process.env.PAYMENT_WEBHOOK_SECRET ?? 'mock-secret-for-local-development',
  );

  constructor(
    private readonly prisma: PrismaService,
    private readonly cart: CartService,
    private readonly audit: AuditService,
    private readonly membership: MembershipService,
  ) {}

  /**
   * Price the basket without buying it, so a supporter can see what a code does before they
   * commit. Reserves nothing.
   */
  async quote(
    userId: string,
    couponCode: string | undefined,
    locale: string,
    now = new Date(),
  ) {
    const cart = await this.prisma.cart.findUnique({ where: { userId } });
    if (!cart) throw AppError.validation('Your basket is empty.');

    const view = await this.cart.describe(cart.id, cart.currency, locale);
    if (view.lines.length === 0) throw AppError.validation('Your basket is empty.');

    const coupon = couponCode
      ? await this.resolveCoupon(couponCode, userId, view.subtotalMinor, now)
      : null;
    const benefits = await this.membership.benefitsFor(userId, now);
    const member = memberDiscount(view.subtotalMinor, benefits);
    const discountMinor = this.combineDiscounts(
      view.subtotalMinor,
      member,
      coupon?.discountMinor ?? 0,
    );

    return {
      subtotalMinor: view.subtotalMinor,
      discountMinor,
      memberDiscountMinor: member,
      couponDiscountMinor: Math.max(0, discountMinor - member),
      totalMinor: view.subtotalMinor - discountMinor,
      currency: view.currency,
      couponCode: coupon?.code ?? null,
      lines: view.lines,
      needsAttention: view.needsAttention,
    };
  }

  /**
   * Reserve the stock, price the order, and start a payment.
   *
   * One transaction, with `FOR UPDATE` on every variant in the basket, ordered by id.
   * **Ordered** matters: two supporters buying the same two shirts in opposite orders would
   * otherwise take the locks in opposite orders and deadlock, and Postgres would resolve it by
   * killing one of them at random.
   */
  async checkout(
    userId: string,
    idempotencyKey: string,
    couponCode: string | undefined,
    locale: string,
    now = new Date(),
  ): Promise<ShopCheckoutResult> {
    if (!idempotencyKey || idempotencyKey.length < 8) {
      throw AppError.validation('An Idempotency-Key header is required for checkout.');
    }

    const replay = await this.prisma.order.findUnique({ where: { idempotencyKey } });
    if (replay) {
      // The whole point of the key. The alternative is a second order and eventually a
      // second charge — a supporter double-tapping "pay" on a slow connection is ordinary.
      if (replay.userId !== userId) throw AppError.forbidden();
      const payment = await this.prisma.payment.findFirst({
        where: { orderId: replay.id },
        select: { providerReference: true },
      });
      return {
        orderId: replay.id,
        subtotalMinor: replay.totalMinor + replay.discountMinor,
        discountMinor: replay.discountMinor,
        totalMinor: replay.totalMinor,
        currency: replay.currency,
        redirectUrl: `/mock-checkout/${payment?.providerReference ?? ''}?order=${replay.id}`,
        status: replay.status,
      };
    }

    const cart = await this.prisma.cart.findUnique({
      where: { userId },
      include: { items: true },
    });
    if (!cart || cart.items.length === 0) throw AppError.validation('Your basket is empty.');

    const orderId = uuidv7();

    const priced = await this.prisma.$transaction(async (tx) => {
      // Ordered by id so concurrent checkouts of overlapping baskets take the locks in the
      // same sequence. Without it, two supporters buying a shirt and a scarf in opposite
      // orders deadlock.
      const variantIds = [...cart.items.map((i) => i.variantId)].sort();

      const locked = await tx.$queryRaw<
        {
          id: string;
          price_minor: number;
          on_hand: number;
          reserved: number;
          currency: string;
          buyable: boolean;
        }[]
      >`SELECT v.id, v.price_minor, v.on_hand, v.reserved, v.currency,
               (v.is_active AND p.status = 'active' AND p.deleted_at IS NULL) AS buyable
        FROM product_variants v
        JOIN products p ON p.id = v.product_id
        WHERE v.id = ANY(${variantIds}::uuid[])
        ORDER BY v.id
        FOR UPDATE OF v`;

      const byId = new Map(locked.map((v) => [v.id, v]));

      let subtotalMinor = 0;
      const lines: { variantId: string; quantity: number; unitPriceMinor: number }[] = [];

      for (const item of cart.items) {
        const variant = byId.get(item.variantId);
        if (!variant) throw AppError.notFound('Product');

        // A basket outlives the shop window: the club can take a product off sale, or delete
        // it, after a supporter put it in. Adding it is refused, so paying for it is too.
        if (!variant.buyable) {
          const label = await tx.productVariant.findUnique({
            where: { id: item.variantId },
            select: { sku: true, size: true, product: { select: { slug: true } } },
          });
          throw AppError.conflict(
            `${label?.product.slug ?? 'An item'}${label?.size ? ` (${label.size})` : ''} ` +
              'is no longer on sale. Remove it from your basket to continue.',
          );
        }

        const available = variant.on_hand - variant.reserved;
        if (item.quantity > available) {
          // Named, because "something in your basket is unavailable" sends a supporter to
          // read every line themselves.
          const label = await tx.productVariant.findUnique({
            where: { id: item.variantId },
            select: { sku: true, size: true },
          });
          throw AppError.conflict(
            available <= 0
              ? `${label?.size ?? label?.sku ?? 'An item'} has sold out.`
              : `Only ${available} left of ${label?.size ?? label?.sku ?? 'an item'}.`,
          );
        }

        // The price comes from the row that was just locked, never from the cart and never
        // from the request.
        subtotalMinor += variant.price_minor * item.quantity;
        lines.push({
          variantId: item.variantId,
          quantity: item.quantity,
          unitPriceMinor: variant.price_minor,
        });

        await tx.productVariant.update({
          where: { id: item.variantId },
          data: { reserved: { increment: item.quantity } },
        });
      }

      const coupon = couponCode
        ? await this.resolveCoupon(couponCode, userId, subtotalMinor, now, tx)
        : null;
      // The member discount is server-side and unconditional — the client never sends it and
      // cannot decline it. Combined with any coupon rather than replaced by it, and the
      // combination is clamped so the two together can never exceed the basket.
      const benefits = await this.membership.benefitsFor(userId, now);
      const discountMinor = this.combineDiscounts(
        subtotalMinor,
        memberDiscount(subtotalMinor, benefits),
        coupon?.discountMinor ?? 0,
      );
      const totalMinor = subtotalMinor - discountMinor;

      const session = await this.provider.createSession(orderId, totalMinor);

      await tx.order.create({
        data: {
          id: orderId,
          userId,
          status: 'pending',
          totalMinor,
          discountMinor,
          ...(coupon ? { couponId: coupon.id } : {}),
          currency: cart.currency,
          // Merchandise has to be handed over. Tickets do not, which is why the default is
          // `not_required` and this is set explicitly.
          fulfilmentStatus: 'awaiting_pickup',
          idempotencyKey,
          items: {
            create: lines.map((l) => ({
              id: uuidv7(),
              productVariantId: l.variantId,
              quantity: l.quantity,
              unitPriceMinor: l.unitPriceMinor,
            })),
          },
          payments: {
            create: [
              {
                id: uuidv7(),
                status: 'pending',
                amountMinor: totalMinor,
                currency: cart.currency,
                provider: this.provider.name,
                providerReference: session.reference,
              },
            ],
          },
        },
      });

      if (coupon) {
        // The redemption row *is* the once-per-supporter rule: a unique index on
        // `(coupon, user)`, so two simultaneous checkouts with the same code cannot both win.
        // The counter is incremented in the same statement rather than read first.
        try {
          await tx.couponRedemption.create({
            data: { id: uuidv7(), couponId: coupon.id, userId, orderId },
          });
        } catch (error) {
          if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === 'P2002'
          ) {
            throw AppError.conflict('You have already used that code.');
          }
          throw error;
        }
        // Conditional, so the last one cannot be handed out twice. `ck_coupons_redemptions`
        // refuses the write if this arithmetic is ever wrong.
        const claimed = await tx.coupon.updateMany({
          where: {
            id: coupon.id,
            OR: [
              { maxRedemptions: null },
              { redeemedCount: { lt: coupon.maxRedemptions ?? 0 } },
            ],
          },
          data: { redeemedCount: { increment: 1 } },
        });
        if (claimed.count === 0) throw AppError.conflict('That code has been fully claimed.');
      }

      await this.audit.record(
        {
          action: 'shop_order.created',
          entityType: 'order',
          entityId: orderId,
          actorUserId: userId,
          afterState: { subtotalMinor, discountMinor, totalMinor, lines: lines.length },
        },
        tx,
      );

      return {
        subtotalMinor,
        discountMinor,
        totalMinor,
        currency: cart.currency,
        redirectUrl: session.redirectUrl,
      };
    });

    // Emptied only once the order exists. Clearing first would lose the basket if the
    // transaction rolled back, and the supporter would have nothing and no order.
    await this.cart.clear(cart.id);

    this.logger.log({ orderId, totalMinor: priced.totalMinor }, 'Shop order created');

    return { orderId, status: 'pending', ...priced };
  }

  /**
   * A member discount and a coupon, together.
   *
   * Added rather than "best of", because a member who was sent an apology code should get
   * both — and clamped to the subtotal, because two generous discounts on a small basket
   * would otherwise take the total negative and ask the provider to pay the supporter.
   */
  private combineDiscounts(subtotalMinor: number, member: number, coupon: number): number {
    return Math.max(0, Math.min(member + coupon, subtotalMinor));
  }

  /**
   * Resolve a code to a discount, or say why not.
   *
   * `unknown` and `inactive` give the same message deliberately — anything else lets somebody
   * enumerate the club's campaigns by trying codes.
   */
  private async resolveCoupon(
    code: string,
    userId: string,
    subtotalMinor: number,
    now: Date,
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<{
    id: string;
    code: string;
    discountMinor: number;
    maxRedemptions: number | null;
  }> {
    const coupon = await tx.coupon.findUnique({ where: { code } });
    if (!coupon) throw AppError.validation(refusalMessage('unknown', 0));

    const alreadyUsed = coupon.oncePerUser
      ? (await tx.couponRedemption.findFirst({
          where: { couponId: coupon.id, userId },
          select: { id: true },
        })) !== null
      : false;

    const terms: CouponTerms = {
      kind: coupon.kind,
      value: coupon.value,
      minSpendMinor: coupon.minSpendMinor,
      startsAt: coupon.startsAt,
      endsAt: coupon.endsAt,
      maxRedemptions: coupon.maxRedemptions,
      redeemedCount: coupon.redeemedCount,
      isActive: coupon.isActive,
    };

    const refusal = checkCoupon(terms, subtotalMinor, now, alreadyUsed);
    if (refusal) throw AppError.validation(refusalMessage(refusal, coupon.minSpendMinor));

    return {
      id: coupon.id,
      code: coupon.code,
      discountMinor: discountFor(terms, subtotalMinor),
      maxRedemptions: coupon.maxRedemptions,
    };
  }
}
