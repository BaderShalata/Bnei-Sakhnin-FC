/**
 * What a basket costs, and what a coupon takes off it.
 *
 * Pure functions taking plain numbers, deliberately. Every one of these is arithmetic that
 * decides what a supporter is charged, and arithmetic that decides what somebody is charged
 * should be testable without a database, a clock, or a request.
 */

export type CouponKind = 'percentage' | 'fixed_amount';

export interface CouponTerms {
  kind: CouponKind;
  /** Percentage points, or agorot. */
  value: number;
  minSpendMinor: number;
  startsAt: Date;
  endsAt: Date | null;
  maxRedemptions: number | null;
  redeemedCount: number;
  isActive: boolean;
}

export type CouponRefusal =
  | 'unknown'
  | 'inactive'
  | 'not_started'
  | 'expired'
  | 'exhausted'
  | 'already_used'
  | 'below_minimum';

/**
 * The discount a coupon gives on a subtotal, in agorot.
 *
 * Two rules that are easy to get wrong and expensive when they are:
 *
 * - **Never more than the subtotal.** A ₪50 code on a ₪30 basket is a ₪30 discount, not a
 *   ₪20 refund. Without the clamp the total goes negative and the provider is asked to take
 *   money out of the club's account.
 * - **Rounded, not truncated.** 10% of ₪19.99 is 199.9 agorot; flooring it is a agora in the
 *   club's favour every time, which is the kind of arithmetic an accountant eventually finds.
 */
export function discountFor(terms: CouponTerms, subtotalMinor: number): number {
  const raw =
    terms.kind === 'percentage'
      ? Math.round((subtotalMinor * terms.value) / 100)
      : terms.value;
  return Math.max(0, Math.min(raw, subtotalMinor));
}

/**
 * Whether a coupon may be used at all, and why not when it may not.
 *
 * A reason rather than a boolean, because "that code has expired" and "that code needs a ₪100
 * basket" send a supporter to two completely different next actions, and "invalid code" sends
 * them to neither.
 *
 * `alreadyUsed` is passed in rather than looked up here: the authoritative answer is a unique
 * index on `(coupon, user)`, and a read here is only a courtesy so the common case gets a
 * sentence instead of a constraint violation.
 */
export function checkCoupon(
  terms: CouponTerms,
  subtotalMinor: number,
  now: Date,
  alreadyUsed: boolean,
): CouponRefusal | null {
  if (!terms.isActive) return 'inactive';
  if (now < terms.startsAt) return 'not_started';
  if (terms.endsAt && now >= terms.endsAt) return 'expired';
  if (terms.maxRedemptions !== null && terms.redeemedCount >= terms.maxRedemptions) {
    return 'exhausted';
  }
  if (alreadyUsed) return 'already_used';
  // Last, so a supporter whose basket is too small is told that rather than being told the
  // code is finished — the first is fixable by adding a scarf.
  if (subtotalMinor < terms.minSpendMinor) return 'below_minimum';
  return null;
}

/** What a supporter is told. Deliberately specific about what to do next. */
export function refusalMessage(reason: CouponRefusal, minSpendMinor: number): string {
  switch (reason) {
    case 'unknown':
    case 'inactive':
      return 'That code is not valid.';
    case 'not_started':
      return 'That code is not active yet.';
    case 'expired':
      return 'That code has expired.';
    case 'exhausted':
      return 'That code has been fully claimed.';
    case 'already_used':
      return 'You have already used that code.';
    case 'below_minimum':
      return `That code needs a basket of at least ₪${Math.floor(minSpendMinor / 100)}.${String(
        minSpendMinor % 100,
      ).padStart(2, '0')}.`;
  }
}
