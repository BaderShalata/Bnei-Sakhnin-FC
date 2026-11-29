import { describe, expect, it } from 'vitest';

import { checkCoupon, discountFor, refusalMessage, type CouponTerms } from './pricing';

/**
 * The arithmetic that decides what a supporter is charged.
 *
 * Tested without a database on purpose: none of these need one, and a rounding rule that can
 * only be exercised through an HTTP request is a rounding rule nobody exercises.
 */
const AT = (minutes: number) => new Date(Date.UTC(2026, 7, 1, 12, 0, 0) + minutes * 60_000);
const NOW = AT(0);

const terms = (over: Partial<CouponTerms> = {}): CouponTerms => ({
  kind: 'percentage',
  value: 10,
  minSpendMinor: 0,
  startsAt: AT(-60),
  endsAt: AT(60),
  maxRedemptions: null,
  redeemedCount: 0,
  isActive: true,
  ...over,
});

describe('what a coupon takes off', () => {
  it('takes a percentage', () => {
    expect(discountFor(terms({ value: 10 }), 10_000)).toBe(1000);
  });

  it('takes a fixed amount', () => {
    expect(discountFor(terms({ kind: 'fixed_amount', value: 2500 }), 10_000)).toBe(2500);
  });

  it('never gives back more than the basket costs', () => {
    // A ₪50 code on a ₪30 basket is a ₪30 discount, not a ₪20 refund. Without the clamp the
    // total goes negative and the provider is asked to take money out of the club's account.
    expect(discountFor(terms({ kind: 'fixed_amount', value: 5000 }), 3000)).toBe(3000);
  });

  it('rounds rather than truncating', () => {
    // 10% of ₪19.99 is 199.9 agorot. Flooring it is a agora in the club's favour every time,
    // which is the kind of arithmetic an accountant eventually finds.
    expect(discountFor(terms({ value: 10 }), 1999)).toBe(200);
    expect(discountFor(terms({ value: 33 }), 100)).toBe(33);
    expect(discountFor(terms({ value: 15 }), 1_010)).toBe(152);
  });

  it('gives nothing on an empty basket rather than a negative', () => {
    expect(discountFor(terms({ kind: 'fixed_amount', value: 5000 }), 0)).toBe(0);
  });
});

describe('whether a coupon may be used', () => {
  it('accepts one inside its window', () => {
    expect(checkCoupon(terms(), 10_000, NOW, false)).toBeNull();
  });

  it('refuses one that has not started', () => {
    expect(checkCoupon(terms({ startsAt: AT(30) }), 10_000, NOW, false)).toBe('not_started');
  });

  it('refuses one that has expired', () => {
    expect(checkCoupon(terms({ endsAt: AT(-1) }), 10_000, NOW, false)).toBe('expired');
  });

  it('treats the closing moment as closed', () => {
    // The boundary, in the direction that matters: a code still good at exactly its end time
    // is a code that outlives its campaign.
    expect(checkCoupon(terms({ endsAt: NOW }), 10_000, NOW, false)).toBe('expired');
  });

  it('refuses one that has been fully claimed', () => {
    expect(
      checkCoupon(terms({ maxRedemptions: 100, redeemedCount: 100 }), 10_000, NOW, false),
    ).toBe('exhausted');
  });

  it('allows the last one', () => {
    expect(
      checkCoupon(terms({ maxRedemptions: 100, redeemedCount: 99 }), 10_000, NOW, false),
    ).toBeNull();
  });

  it('refuses a supporter their second go', () => {
    expect(checkCoupon(terms(), 10_000, NOW, true)).toBe('already_used');
  });

  it('refuses a basket below the minimum', () => {
    expect(checkCoupon(terms({ minSpendMinor: 15_000 }), 10_000, NOW, false)).toBe(
      'below_minimum',
    );
  });

  it('tells a supporter the code is finished before telling them to spend more', () => {
    // Ordering, and it matters: telling somebody to add a scarf to use a code that has run
    // out sends them to buy something on a false promise.
    const exhausted = terms({ maxRedemptions: 1, redeemedCount: 1, minSpendMinor: 20_000 });

    expect(checkCoupon(exhausted, 100, NOW, false)).toBe('exhausted');
  });

  it('refuses an inactive code before anything else', () => {
    expect(checkCoupon(terms({ isActive: false, startsAt: AT(30) }), 0, NOW, false)).toBe(
      'inactive',
    );
  });
});

describe('what the supporter is told', () => {
  it('names the minimum in shekels and agorot', () => {
    // ₪150.05, not ₪150.5 — the same integer arithmetic as everywhere else money is shown.
    expect(refusalMessage('below_minimum', 15_005)).toContain('₪150.05');
  });

  it('says nothing about why an unknown code is unknown', () => {
    // An unknown code and a deactivated one give the same answer. Anything else is a way to
    // enumerate the club's campaigns.
    expect(refusalMessage('unknown', 0)).toBe(refusalMessage('inactive', 0));
  });
});
