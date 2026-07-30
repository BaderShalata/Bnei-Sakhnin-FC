/**
 * What a membership is actually worth.
 *
 * Pure functions over plain numbers. Each of these decides money or points, and the whole
 * point of Phase 7 is that these are *enforced* rather than printed on a card — so they are
 * testable without a database, a clock or a request.
 */

export interface TierBenefits {
  /** Hundredths. 150 is ×1.5. */
  loyaltyMultiplierBps: number;
  shopDiscountPercent: number;
  ticketPriorityHours: number;
  allowsSeasonTicket: boolean;
}

/** No membership. Every benefit at its neutral value, so callers need no null handling. */
export const NO_MEMBERSHIP: TierBenefits = {
  loyaltyMultiplierBps: 100,
  shopDiscountPercent: 0,
  ticketPriorityHours: 0,
  allowsSeasonTicket: false,
};

/**
 * Points, multiplied.
 *
 * Integer arithmetic throughout, and **rounded rather than truncated**. A ×1.5 member earning
 * 25 points should get 38, not 37: flooring is a point in the club's favour every single time,
 * which over a season is a number a supporter can notice and nobody can explain.
 *
 * The multiplier never reduces an award. A tier configured below 1.0 would make membership
 * cost points, and while the CHECK constraint refuses that, arithmetic that would produce it
 * should not exist either.
 */
export function multiplyPoints(basePoints: number, benefits: TierBenefits): number {
  if (basePoints <= 0) return basePoints;
  const bps = Math.max(100, benefits.loyaltyMultiplierBps);
  return Math.round((basePoints * bps) / 100);
}

/**
 * The member discount on a basket, in agorot.
 *
 * Rounded, clamped, and never more than the basket — the same three rules as a coupon, because
 * it is the same kind of arithmetic and the same kind of mistake.
 */
export function memberDiscount(subtotalMinor: number, benefits: TierBenefits): number {
  if (subtotalMinor <= 0 || benefits.shopDiscountPercent <= 0) return 0;
  const raw = Math.round((subtotalMinor * benefits.shopDiscountPercent) / 100);
  return Math.max(0, Math.min(raw, subtotalMinor));
}

/**
 * Whether this supporter may buy yet.
 *
 * Priority is a window *before* general sale, not a separate allocation. `generalSaleAt` is
 * when everybody can buy; a member with twenty-four hours of priority may buy from
 * twenty-four hours before that.
 *
 * A supporter with no membership is not "refused" — they are simply subject to the general
 * time, which is the same rule applied with a zero window.
 */
export function mayBuyYet(
  generalSaleAt: Date | null,
  benefits: TierBenefits,
  now: Date,
): { allowed: true } | { allowed: false; opensAt: Date } {
  // No configured general sale means on sale now. A null here is "the club did not set a
  // window", not "nobody may buy" — defaulting the other way would silently close sales for
  // every fixture whose window nobody filled in.
  if (!generalSaleAt) return { allowed: true };

  const opensAt = new Date(
    generalSaleAt.getTime() - benefits.ticketPriorityHours * 60 * 60 * 1000,
  );
  return now >= opensAt ? { allowed: true } : { allowed: false, opensAt };
}

/**
 * The card number a supporter reads out on the phone.
 *
 * Grouped in fours because that is how people read digits aloud, and derived from a random
 * source rather than from a counter — a sequential number tells the holder how many members
 * the club has and lets them guess somebody else's.
 */
export function formatCardNumber(digits: string): string {
  const clean = digits.replace(/\D/g, '').padStart(12, '0').slice(0, 12);
  return `${clean.slice(0, 4)} ${clean.slice(4, 8)} ${clean.slice(8, 12)}`;
}

/**
 * When to remind somebody their membership is ending.
 *
 * Fourteen days, and **only once** — the `renewalRemindedAt` column is what makes that true
 * across a restart. A renewal reminder sent nightly for a fortnight is how a supporter learns
 * to filter the club's email.
 */
export const RENEWAL_REMINDER_DAYS = 14;

export function needsRenewalReminder(
  membership: { endsAt: Date; renewalRemindedAt: Date | null; status: string },
  now: Date,
): boolean {
  if (membership.status !== 'active') return false;
  if (membership.renewalRemindedAt !== null) return false;
  const dueFrom = new Date(
    membership.endsAt.getTime() - RENEWAL_REMINDER_DAYS * 24 * 60 * 60 * 1000,
  );
  // Not after it has already expired: at that point the message is "renew", not "renew soon",
  // and it is a different email.
  return now >= dueFrom && now < membership.endsAt;
}

/**
 * The multiplier, as a supporter reads it.
 *
 * Trailing zeros trimmed, and **no rounding**: 125 must render as "×1.25", not "×1.3". Fixing
 * this at one decimal place misstated a real tier by four per cent, in the club's favour,
 * which is the worse of the two directions to be wrong in.
 */
export function formatMultiplier(bps: number): string {
  const whole = Math.floor(bps / 100);
  const rest = bps % 100;
  if (rest === 0) return `×${whole}`;
  if (rest % 10 === 0) return `×${whole}.${rest / 10}`;
  return `×${whole}.${String(rest).padStart(2, '0')}`;
}
