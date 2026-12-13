/**
 * Money, as an integer number of agorot.
 *
 * Never a float. A ticket price that arrives as 4499.999999999999 is a defect, not a rounding
 * preference, and floating-point currency is the kind of mistake that is invisible until an
 * accountant finds it a season later.
 *
 * These live in `lib/` rather than beside the page that uses them because a `'use server'`
 * file may only export async functions — Next refuses to build otherwise, which is how this
 * arrived here. Typecheck passed either way; the build is what caught it.
 */

/**
 * Shekels as typed by a person, into agorot as stored by the database.
 *
 * `45.5` must become 4550, not 455 — a factor of ten is the club selling a ₪45 ticket for
 * ₪4.50, five hundred times, before anyone notices. `Math.round` rather than a truncation,
 * because `19.99 * 100` is 1998.9999999999998 in IEEE 754 and flooring it prices every one of
 * those a agora light.
 *
 * Null for anything that is not a price. Not zero: a zero here would put tickets on sale for
 * nothing.
 */
export function shekelsToMinor(input: string): number | null {
  const trimmed = input.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  return Math.round(Number(trimmed) * 100);
}

/** Agorot back to something a person reads. ₪45.05 must not render as ₪45.5. */
export function formatMinor(minor: number, currency = 'ILS'): string {
  const sign = minor < 0 ? '-' : '';
  const abs = Math.abs(minor);
  const symbol = currency === 'ILS' ? '₪' : `${currency} `;
  return `${sign}${symbol}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}
