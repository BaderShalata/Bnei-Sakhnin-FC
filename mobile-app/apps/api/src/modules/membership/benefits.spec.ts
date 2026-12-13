import { describe, expect, it } from 'vitest';

import {
  formatCardNumber,
  formatMultiplier,
  mayBuyYet,
  memberDiscount,
  multiplyPoints,
  needsRenewalReminder,
  NO_MEMBERSHIP,
  type TierBenefits,
} from './benefits';

/**
 * What a membership is actually worth.
 *
 * The whole point of Phase 7 is that these benefits are enforced rather than printed on a
 * card, so this is where the enforcement is pinned. Every one of them decides money, points,
 * or whether somebody can buy a ticket before everybody else.
 */
const tier = (over: Partial<TierBenefits> = {}): TierBenefits => ({
  ...NO_MEMBERSHIP,
  ...over,
});

describe('the loyalty multiplier', () => {
  it('leaves a non-member alone', () => {
    expect(multiplyPoints(25, NO_MEMBERSHIP)).toBe(25);
  });

  it('multiplies a member’s points', () => {
    expect(multiplyPoints(20, tier({ loyaltyMultiplierBps: 150 }))).toBe(30);
  });

  it('rounds rather than truncating', () => {
    // ×1.5 on 25 is 37.5. Flooring is a point in the club's favour every single time, which
    // over a season is a number a supporter can notice and nobody can explain.
    expect(multiplyPoints(25, tier({ loyaltyMultiplierBps: 150 }))).toBe(38);
    expect(multiplyPoints(7, tier({ loyaltyMultiplierBps: 125 }))).toBe(9);
  });

  it('never reduces an award', () => {
    // The CHECK constraint refuses a tier below 1.0, but arithmetic that could produce one
    // should not exist either — a membership must never cost points.
    expect(multiplyPoints(20, tier({ loyaltyMultiplierBps: 50 }))).toBe(20);
  });

  it('leaves a deduction alone', () => {
    // Spending 100 points must cost 100, not 150. Multiplying a debit would make membership
    // punish the member for using it.
    expect(multiplyPoints(-100, tier({ loyaltyMultiplierBps: 150 }))).toBe(-100);
  });

  it('leaves zero at zero', () => {
    expect(multiplyPoints(0, tier({ loyaltyMultiplierBps: 200 }))).toBe(0);
  });
});

describe('the member discount', () => {
  it('is nothing without a membership', () => {
    expect(memberDiscount(10_000, NO_MEMBERSHIP)).toBe(0);
  });

  it('takes its percentage', () => {
    expect(memberDiscount(10_000, tier({ shopDiscountPercent: 10 }))).toBe(1000);
  });

  it('rounds rather than truncating', () => {
    // 10% of ₪19.99 is 199.9 agorot.
    expect(memberDiscount(1999, tier({ shopDiscountPercent: 10 }))).toBe(200);
  });

  it('never exceeds the basket', () => {
    expect(memberDiscount(0, tier({ shopDiscountPercent: 20 }))).toBe(0);
    expect(memberDiscount(50, tier({ shopDiscountPercent: 50 }))).toBe(25);
  });
});

describe('the priority window', () => {
  const AT = (hours: number) => new Date(Date.UTC(2026, 7, 1, 12, 0, 0) + hours * 3600_000);
  const GENERAL_SALE = AT(0);

  it('lets a member in early', () => {
    expect(mayBuyYet(GENERAL_SALE, tier({ ticketPriorityHours: 24 }), AT(-12))).toEqual({
      allowed: true,
    });
  });

  it('holds a non-member until general sale', () => {
    const result = mayBuyYet(GENERAL_SALE, NO_MEMBERSHIP, AT(-12));

    expect(result.allowed).toBe(false);
    if (!result.allowed) expect(result.opensAt).toEqual(GENERAL_SALE);
  });

  it('tells a member when their window opens, not just no', () => {
    // "Not yet" with no time is indistinguishable from "never", and a member who paid for
    // priority is exactly the person who will ask.
    const result = mayBuyYet(GENERAL_SALE, tier({ ticketPriorityHours: 24 }), AT(-30));

    expect(result.allowed).toBe(false);
    if (!result.allowed) expect(result.opensAt).toEqual(AT(-24));
  });

  it('lets everybody in once general sale has arrived', () => {
    expect(mayBuyYet(GENERAL_SALE, NO_MEMBERSHIP, AT(0))).toEqual({ allowed: true });
    expect(mayBuyYet(GENERAL_SALE, NO_MEMBERSHIP, AT(1))).toEqual({ allowed: true });
  });

  it('treats a fixture with no window as on sale', () => {
    // A null is "the club did not set a window", not "nobody may buy". Defaulting the other
    // way would silently close sales for every fixture whose window nobody filled in.
    expect(mayBuyYet(null, NO_MEMBERSHIP, AT(-100))).toEqual({ allowed: true });
  });
});

describe('the card number', () => {
  it('groups digits in fours, the way people read them aloud', () => {
    expect(formatCardNumber('123456789012')).toBe('1234 5678 9012');
  });

  it('pads a short number rather than producing a ragged one', () => {
    expect(formatCardNumber('42')).toBe('0000 0000 0042');
  });

  it('ignores anything that is not a digit', () => {
    expect(formatCardNumber('1234-5678-9012')).toBe('1234 5678 9012');
  });
});

describe('the renewal reminder', () => {
  const DAY = 24 * 3600_000;
  const now = new Date(Date.UTC(2026, 7, 1, 12, 0, 0));
  const membership = (over: Record<string, unknown> = {}) => ({
    endsAt: new Date(now.getTime() + 10 * DAY),
    renewalRemindedAt: null,
    status: 'active',
    ...over,
  });

  it('is due inside the fortnight', () => {
    expect(needsRenewalReminder(membership(), now)).toBe(true);
  });

  it('is not due yet a month out', () => {
    expect(
      needsRenewalReminder(membership({ endsAt: new Date(now.getTime() + 30 * DAY) }), now),
    ).toBe(false);
  });

  it('is sent once, not nightly for a fortnight', () => {
    // The column is what makes that true across a restart. A reminder every night is how a
    // supporter learns to filter the club's email.
    expect(needsRenewalReminder(membership({ renewalRemindedAt: now }), now)).toBe(false);
  });

  it('stops once it has actually expired', () => {
    // At that point the message is "renew", not "renew soon", and it is a different email.
    expect(
      needsRenewalReminder(membership({ endsAt: new Date(now.getTime() - DAY) }), now),
    ).toBe(false);
  });

  it('says nothing about a cancelled membership', () => {
    expect(needsRenewalReminder(membership({ status: 'cancelled' }), now)).toBe(false);
  });
});

describe('how the multiplier reads', () => {
  it('drops the decimal when there is none', () => {
    expect(formatMultiplier(200)).toBe('×2');
    expect(formatMultiplier(100)).toBe('×1');
  });

  it('shows one place when one is enough', () => {
    expect(formatMultiplier(150)).toBe('×1.5');
  });

  it('shows two places rather than rounding a benefit away', () => {
    // This is the bug it was written for: 125 rendered at a fixed one decimal place reads as
    // "×1.3", which overstates the benefit by four per cent — in the club's favour, which is
    // the worse of the two directions to be wrong in.
    expect(formatMultiplier(125)).toBe('×1.25');
    expect(formatMultiplier(133)).toBe('×1.33');
  });
});
